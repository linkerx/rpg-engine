import * as THREE from 'three';
import { createIsometricCamera, updateCameraTarget } from '@engine/core/IsometricCamera';
import { MapRenderer } from '@engine/world/MapRenderer';
import { MapData } from '@engine/world/MapData';
import { Player } from '@engine/entities/Player';
import { InputManager } from '@engine/input/InputManager';
import { CollisionMap } from '@engine/world/CollisionMap';

export class EditorEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private mapRenderer: MapRenderer;
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private animationFrameId: number | null = null;
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private clock = new THREE.Clock();

  // Camera pan state
  private isPanning = false;
  private panStart = new THREE.Vector2();
  private cameraTarget = new THREE.Vector3();

  private onTileClick: ((x: number, z: number) => void) | null = null;
  private isDragging = false;
  private lastDragTile = { x: -1, z: -1 };

  // Collision overlay
  private collisionOverlays: THREE.Mesh[] = [];

  // Play mode
  private _playing = false;
  private player: Player | null = null;
  private input: InputManager;
  private currentMapData: MapData | null = null;
  private savedViewSize: number | null = null;
  private savedCameraTarget = new THREE.Vector3();

  // Transparency for occluding objects
  private fadedMeshes = new Set<THREE.Mesh>();
  private occlusionRaycaster = new THREE.Raycaster();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setClearColor(0x222233);

    this.scene = new THREE.Scene();

    const rect = canvas.getBoundingClientRect();
    this.camera = createIsometricCamera(rect.width, rect.height);
    this.cameraTarget.set(256, 0, 256);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(200, 400, 200);
    this.scene.add(ambientLight, dirLight);

    this.mapRenderer = new MapRenderer();
    this.input = new InputManager();

    this.handleResize = this.handleResize.bind(this);
    this.handleMouseDown = this.handleMouseDown.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);
    this.handleWheel = this.handleWheel.bind(this);

    window.addEventListener('resize', this.handleResize);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    canvas.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('wheel', this.handleWheel);

    this.handleResize();
  }

  get playing(): boolean {
    return this._playing;
  }

  debugOcclusion() {
    const group = this.mapRenderer.getGroup();
    let tallCount = 0;
    let totalChildren = group.children.length;
    const playerPos = this.player?.position;

    for (const child of group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const params = (child.geometry as THREE.BoxGeometry).parameters;
      if (params && params.height > 1) tallCount++;
    }

    return { totalChildren, tallCount, playerPos: playerPos ? { x: playerPos.x, y: playerPos.y, z: playerPos.z } : null, fadedCount: this.fadedMeshes.size };
  }

  setOnTileClick(callback: (x: number, z: number) => void) {
    this.onTileClick = callback;
  }

  loadMap(mapData: MapData) {
    this.currentMapData = mapData;
    const group = this.mapRenderer.render(mapData);
    if (!group.parent) {
      this.scene.add(group);
    }

    // Center camera on map
    const centerX = ((mapData.width - 1) * mapData.tileSize) / 2;
    const centerZ = ((mapData.height - 1) * mapData.tileSize) / 2;
    this.cameraTarget.set(centerX, 0, centerZ);

    this.fitMapToView(mapData);
  }

  updateMap(mapData: MapData) {
    this.currentMapData = mapData;

    if (this.mapRenderer.needsFullRebuild(mapData)) {
      this.loadMap(mapData);
      return;
    }

    if (this.mapRenderer.needsGeometryUpdate(mapData)) {
      // Rebuild geometry but keep camera position/zoom
      this.mapRenderer.render(mapData);
      return;
    }

    // Fast path: just sync tile colors, no rebuild
    this.mapRenderer.syncTiles(mapData);
  }

  private fitMapToView(mapData: MapData) {
    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    if (!parent) return;

    const aspect = parent.clientWidth / parent.clientHeight;
    const mapWorldSize = Math.max(mapData.width, mapData.height) * mapData.tileSize;

    // In isometric view, a square map appears as a diamond.
    // The diamond's visual height is approximately mapWorldSize * 0.82 (empirical factor for true isometric).
    // Add 10% padding.
    const visualHeight = mapWorldSize * 0.82 * 1.1;
    const visualWidth = mapWorldSize * 1.1;

    // Pick the larger constraint
    const viewSize = Math.max(visualHeight, visualWidth / aspect);
    this.setZoom(viewSize);
  }

  enterPlayMode() {
    if (this._playing || !this.currentMapData) return;
    this._playing = true;

    const mapData = this.currentMapData;
    const spawn = mapData.spawns['default'] ?? { x: Math.floor(mapData.width / 2), z: Math.floor(mapData.height / 2) };

    this.player = new Player();
    this.player.setPosition(spawn.x * mapData.tileSize, spawn.z * mapData.tileSize);
    this.player.setCollisionMap(new CollisionMap(mapData));
    this.scene.add(this.player.mesh);

    // Save editor camera state and zoom in for play mode
    this.savedViewSize = this.camera.top;
    this.savedCameraTarget = this.cameraTarget.clone();
    this.setZoom(30);

    this.input.attach();
    this.clock.start();
  }

  exitPlayMode() {
    if (!this._playing) return;
    this._playing = false;

    // Restore any faded meshes
    for (const mesh of this.fadedMeshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = 1;
      mat.transparent = false;
      mat.depthWrite = true;
      mat.needsUpdate = true;
      mesh.renderOrder = 0;
    }
    this.fadedMeshes.clear();

    if (this.player) {
      this.scene.remove(this.player.mesh);
      this.player = null;
    }

    // Restore editor camera state
    if (this.savedViewSize !== null) {
      this.setZoom(this.savedViewSize);
      this.cameraTarget.copy(this.savedCameraTarget);
      this.savedViewSize = null;
    }

    this.input.detach();
  }

  private setZoom(viewSize: number) {
    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    if (!parent) return;
    const aspect = parent.clientWidth / parent.clientHeight;
    this.camera.left = -viewSize * aspect;
    this.camera.right = viewSize * aspect;
    this.camera.top = viewSize;
    this.camera.bottom = -viewSize;
    this.camera.updateProjectionMatrix();
  }

  showCollisionOverlay(mapData: MapData) {
    this.clearCollisionOverlay();

    for (let z = 0; z < mapData.height; z++) {
      for (let x = 0; x < mapData.width; x++) {
        const tile = mapData.tiles[z]![x]!;
        if (!tile.walkable) {
          const geometry = new THREE.BoxGeometry(
            mapData.tileSize * 0.9,
            0.15,
            mapData.tileSize * 0.9,
          );
          const material = new THREE.MeshBasicMaterial({
            color: 0xff0000,
            transparent: true,
            opacity: 0.5,
          });
          const mesh = new THREE.Mesh(geometry, material);
          const tileH = tile.height ?? 0;
          mesh.position.set(x * mapData.tileSize, Math.max(0, tileH) + 0.08, z * mapData.tileSize);
          this.scene.add(mesh);
          this.collisionOverlays.push(mesh);
        }
      }
    }
  }

  clearCollisionOverlay() {
    for (const mesh of this.collisionOverlays) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.collisionOverlays = [];
  }

  start() {
    this.clock.start();
    this.loop();
  }

  stop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.input.detach();
    const canvas = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResize);
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    canvas.removeEventListener('mousemove', this.handleMouseMove);
    canvas.removeEventListener('mouseup', this.handleMouseUp);
    canvas.removeEventListener('wheel', this.handleWheel);
    this.mapRenderer.dispose();
    this.renderer.dispose();
  }

  private loop = () => {
    this.animationFrameId = requestAnimationFrame(this.loop);

    if (this._playing && this.player) {
      const delta = this.clock.getDelta();
      this.player.update(delta, this.input.getDirection());
      updateCameraTarget(this.camera, this.player.position);
      this.updateOcclusion();
    } else {
      this.updateCamera();
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateOcclusion() {
    if (!this.player || !this.currentMapData) return;

    const playerPos = this.player.position;
    const mapGroup = this.mapRenderer.getGroup();
    const nowBlocking = new Set<THREE.Mesh>();

    // Project player to screen NDC, then cast a grid of rays to find occluding objects
    const ndc = playerPos.clone().project(this.camera);
    const spread = 0.03;
    const offsets = [
      [0, 0], [-spread, 0], [spread, 0], [0, -spread], [0, spread],
      [-spread, -spread], [spread, -spread], [-spread, spread], [spread, spread],
    ];

    const distToPlayer = this.camera.position.distanceTo(playerPos);
    const playerDepth = playerPos.x + playerPos.z;

    for (const [ox, oy] of offsets as [number, number][]) {
      this.occlusionRaycaster.setFromCamera(
        new THREE.Vector2(ndc.x + ox, ndc.y + oy),
        this.camera,
      );
      const hits = this.occlusionRaycaster.intersectObjects(mapGroup.children, false);
      for (const hit of hits) {
        if (hit.distance >= distToPlayer) break;
        const mesh = hit.object as THREE.Mesh;
        const params = (mesh.geometry as THREE.BoxGeometry).parameters;
        // Only fade tall objects that are between camera and player (higher x+z)
        if (params && params.height > 8 && mesh.position.x + mesh.position.z > playerDepth) {
          nowBlocking.add(mesh);
        }
      }
    }

    // Fade newly blocking meshes
    for (const mesh of nowBlocking) {
      if (!this.fadedMeshes.has(mesh)) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.transparent = true;
        mat.opacity = 0.6;
        mat.depthWrite = false;
        mat.needsUpdate = true;
        mesh.renderOrder = 999;
        this.fadedMeshes.add(mesh);
      }
    }

    // Restore meshes no longer blocking
    for (const mesh of this.fadedMeshes) {
      if (!nowBlocking.has(mesh)) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.opacity = 1;
        mat.transparent = false;
        mat.depthWrite = true;
        mat.needsUpdate = true;
        mesh.renderOrder = 0;
        this.fadedMeshes.delete(mesh);
      }
    }
  }

  private updateCamera() {
    const offset = new THREE.Vector3(500, 500, 500);
    this.camera.position.copy(this.cameraTarget).add(offset);
    this.camera.lookAt(this.cameraTarget);
  }

  private handleResize() {
    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    if (!parent) return;

    const width = parent.clientWidth;
    const height = parent.clientHeight;
    this.renderer.setSize(width, height);

    // Preserve current zoom level, just update aspect ratio
    const viewSize = this.camera.top || 300;
    const aspect = width / height;
    this.camera.left = -viewSize * aspect;
    this.camera.right = viewSize * aspect;
    this.camera.top = viewSize;
    this.camera.bottom = -viewSize;
    this.camera.updateProjectionMatrix();
  }

  private getWorldPosition(clientX: number, clientY: number): THREE.Vector3 | null {
    const canvas = this.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersection = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, intersection);
    return hit ? intersection : null;
  }

  private getTileAt(clientX: number, clientY: number): { x: number; z: number } | null {
    if (!this.currentMapData) return null;
    const ts = this.currentMapData.tileSize;

    const canvas = this.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Raycast against tile meshes first (handles elevated/lowered tiles)
    const mapGroup = this.mapRenderer.getGroup();
    const hits = this.raycaster.intersectObjects(mapGroup.children, false);
    for (const hit of hits) {
      if (hit.object.userData.skipRaycast) continue;
      const pos = hit.object.position;
      return { x: Math.round(pos.x / ts), z: Math.round(pos.z / ts) };
    }

    // Fallback to ground plane for empty areas
    const intersection = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, intersection);
    if (!hit) return null;
    return { x: Math.round(intersection.x / ts), z: Math.round(intersection.z / ts) };
  }

  private handleMouseDown(e: MouseEvent) {
    if (this._playing) return;

    if (e.button === 1 || e.button === 2) {
      this.isPanning = true;
      this.panStart.set(e.clientX, e.clientY);
      e.preventDefault();
      return;
    }

    if (e.button === 0) {
      const tile = this.getTileAt(e.clientX, e.clientY);
      if (tile && this.onTileClick) {
        this.isDragging = true;
        this.lastDragTile = { x: tile.x, z: tile.z };
        this.onTileClick(tile.x, tile.z);
      }
    }
  }

  private handleMouseMove(e: MouseEvent) {
    if (this._playing) return;

    if (this.isPanning) {
      const prevWorld = this.getWorldPosition(this.panStart.x, this.panStart.y);
      const currWorld = this.getWorldPosition(e.clientX, e.clientY);
      this.panStart.set(e.clientX, e.clientY);

      if (prevWorld && currWorld) {
        this.cameraTarget.x -= currWorld.x - prevWorld.x;
        this.cameraTarget.z -= currWorld.z - prevWorld.z;
      }
    }

    if (this.isDragging && this.onTileClick) {
      const tile = this.getTileAt(e.clientX, e.clientY);
      if (tile && (tile.x !== this.lastDragTile.x || tile.z !== this.lastDragTile.z)) {
        this.lastDragTile = { x: tile.x, z: tile.z };
        this.onTileClick(tile.x, tile.z);
      }
    }
  }

  private handleMouseUp(e: MouseEvent) {
    if (e.button === 1 || e.button === 2) {
      this.isPanning = false;
    }
    if (e.button === 0) {
      this.isDragging = false;
    }
  }

  private handleWheel(e: WheelEvent) {
    e.preventDefault();
    const zoomSpeed = 15;
    const viewSize = this.camera.top + (e.deltaY > 0 ? zoomSpeed : -zoomSpeed);
    const clamped = Math.max(20, Math.min(500, viewSize));

    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    if (!parent) return;

    const aspect = parent.clientWidth / parent.clientHeight;
    this.camera.left = -clamped * aspect;
    this.camera.right = clamped * aspect;
    this.camera.top = clamped;
    this.camera.bottom = -clamped;
    this.camera.updateProjectionMatrix();
  }
}
