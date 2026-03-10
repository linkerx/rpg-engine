import * as THREE from 'three';
import { MapData } from './MapData';

export class MapRenderer {
  private group = new THREE.Group();
  private tileMeshes: THREE.Mesh[][] = [];
  private gridLines: THREE.LineSegments | null = null;
  private currentWidth = 0;
  private currentHeight = 0;

  getGroup(): THREE.Group {
    return this.group;
  }

  render(mapData: MapData): THREE.Group {
    this.dispose();

    const { width, height, tileSize, tiles } = mapData;
    this.currentWidth = width;
    this.currentHeight = height;

    for (let z = 0; z < height; z++) {
      const row: THREE.Mesh[] = [];
      for (let x = 0; x < width; x++) {
        const tile = tiles[z]![x]!;
        const h = tile.height;

        if (h < 0) {
          // Negative height: depression box from h to 0 (open top)
          // Floor at the bottom
          const depthColor = new THREE.Color(tile.color).multiplyScalar(0.6);
          const floorGeo = new THREE.PlaneGeometry(tileSize, tileSize);
          const floorMat = new THREE.MeshStandardMaterial({ color: depthColor, side: THREE.DoubleSide });
          const floorMesh = new THREE.Mesh(floorGeo, floorMat);
          floorMesh.rotation.x = -Math.PI / 2;
          floorMesh.position.set(x * tileSize, h, z * tileSize);
          floorMesh.userData.skipRaycast = true;
          this.group.add(floorMesh);

          // Only add walls on edges where neighbor is land (h >= 0) or map border
          const wallColor = new THREE.Color(tile.color).multiplyScalar(0.75);
          const wallH = -h; // positive wall height
          const half = tileSize / 2;

          // Front wall (z-1 neighbor)
          const frontNeighbor = tiles[z - 1]?.[x];
          if (!frontNeighbor || frontNeighbor.height >= 0) {
            const geo = new THREE.PlaneGeometry(tileSize, wallH);
            const mat = new THREE.MeshStandardMaterial({ color: wallColor, side: THREE.DoubleSide });
            const wm = new THREE.Mesh(geo, mat);
            wm.position.set(x * tileSize, h + wallH / 2, z * tileSize - half);
            wm.userData.skipRaycast = true;
            this.group.add(wm);
          }

          // Left wall (x-1 neighbor)
          const leftNeighbor = tiles[z]?.[x - 1];
          if (!leftNeighbor || leftNeighbor.height >= 0) {
            const geo = new THREE.PlaneGeometry(tileSize, wallH);
            const mat = new THREE.MeshStandardMaterial({ color: wallColor, side: THREE.DoubleSide });
            const wm = new THREE.Mesh(geo, mat);
            wm.position.set(x * tileSize - half, h + wallH / 2, z * tileSize);
            wm.rotation.y = Math.PI / 2;
            wm.userData.skipRaycast = true;
            this.group.add(wm);
          }

          // Back wall (z+1 neighbor)
          const backNeighbor = tiles[z + 1]?.[x];
          if (!backNeighbor || backNeighbor.height >= 0) {
            const geo = new THREE.PlaneGeometry(tileSize, wallH);
            const mat = new THREE.MeshStandardMaterial({ color: wallColor, side: THREE.DoubleSide });
            const wm = new THREE.Mesh(geo, mat);
            wm.position.set(x * tileSize, h + wallH / 2, z * tileSize + half);
            wm.userData.skipRaycast = true;
            this.group.add(wm);
          }

          // Right wall (x+1 neighbor)
          const rightNeighbor = tiles[z]?.[x + 1];
          if (!rightNeighbor || rightNeighbor.height >= 0) {
            const geo = new THREE.PlaneGeometry(tileSize, wallH);
            const mat = new THREE.MeshStandardMaterial({ color: wallColor, side: THREE.DoubleSide });
            const wm = new THREE.Mesh(geo, mat);
            wm.position.set(x * tileSize + half, h + wallH / 2, z * tileSize);
            wm.rotation.y = Math.PI / 2;
            wm.userData.skipRaycast = true;
            this.group.add(wm);
          }

          // Placeholder mesh for tileMeshes array (floor acts as reference)
          const placeholderGeo = new THREE.BoxGeometry(tileSize, 0.01, tileSize);
          const placeholderMat = new THREE.MeshStandardMaterial({ color: tile.color, visible: false });
          const mesh = new THREE.Mesh(placeholderGeo, placeholderMat);
          mesh.position.set(x * tileSize, h, z * tileSize);
          this.group.add(mesh);
          row.push(mesh);

          // Transparent water surface at ground level
          const waterGeo = new THREE.PlaneGeometry(tileSize, tileSize);
          const waterMat = new THREE.MeshStandardMaterial({
            color: 0x2255aa,
            transparent: true,
            opacity: 0.3,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const waterMesh = new THREE.Mesh(waterGeo, waterMat);
          waterMesh.rotation.x = -Math.PI / 2;
          waterMesh.position.set(x * tileSize, 0.05, z * tileSize);
          waterMesh.renderOrder = 1;
          waterMesh.userData.skipRaycast = true;
          this.group.add(waterMesh);
        } else {
          // Positive/zero height: solid box
          const thickness = Math.max(0.1, h);
          const geometry = new THREE.BoxGeometry(tileSize, thickness, tileSize);
          const material = new THREE.MeshStandardMaterial({
            color: tile.color,
          });
          const mesh = new THREE.Mesh(geometry, material);
          mesh.position.set(x * tileSize, h / 2, z * tileSize);
          this.group.add(mesh);
          row.push(mesh);
        }
      }
      this.tileMeshes.push(row);
    }

    // Build side walls where adjacent tiles have different heights
    this.buildHeightWalls(mapData);

    this.gridLines = this.buildGrid(width, height, tileSize);
    this.group.add(this.gridLines);

    this.renderObjects(mapData);

    return this.group;
  }

  syncTiles(mapData: MapData) {
    const { tiles } = mapData;
    for (let z = 0; z < mapData.height; z++) {
      for (let x = 0; x < mapData.width; x++) {
        const tile = tiles[z]![x]!;
        const mesh = this.tileMeshes[z]?.[x];
        if (mesh) {
          (mesh.material as THREE.MeshStandardMaterial).color.set(tile.color);
        }
      }
    }
  }

  needsFullRebuildForHeight(mapData: MapData): boolean {
    const { tiles } = mapData;
    for (let z = 0; z < mapData.height; z++) {
      for (let x = 0; x < mapData.width; x++) {
        const tile = tiles[z]![x]!;
        const mesh = this.tileMeshes[z]?.[x];
        if (mesh) {
          const currentH = tile.height;
          const expectedY = currentH / 2;
          if (Math.abs(mesh.position.y - expectedY) > 0.01) return true;
        }
      }
    }
    return false;
  }

  needsFullRebuild(mapData: MapData): boolean {
    return mapData.width !== this.currentWidth || mapData.height !== this.currentHeight;
  }

  needsGeometryUpdate(mapData: MapData): boolean {
    return this.needsFullRebuildForHeight(mapData);
  }

  private renderObjects(mapData: MapData) {
    const { tileSize, tiles } = mapData;
    for (const obj of mapData.objects) {
      const objH = obj.height || tileSize * 0.8;
      const geometry = new THREE.BoxGeometry(
        tileSize * 0.8,
        objH,
        tileSize * 0.8,
      );
      const material = new THREE.MeshStandardMaterial({ color: obj.color });
      const mesh = new THREE.Mesh(geometry, material);
      // Place object on top of tile height
      const tileX = Math.floor(obj.x);
      const tileZ = Math.floor(obj.z);
      const tileH = (tiles[tileZ]?.[tileX]?.height ?? 0);
      const baseY = Math.max(0, tileH);
      mesh.position.set(
        obj.x * tileSize,
        baseY + objH / 2,
        obj.z * tileSize,
      );
      mesh.userData = { objectId: obj.id };
      this.group.add(mesh);
    }
  }

  private buildHeightWalls(mapData: MapData) {
    const { width, height, tileSize, tiles } = mapData;
    const half = tileSize / 2;

    // Check each pair of adjacent tiles (right neighbor and bottom neighbor)
    for (let z = 0; z < height; z++) {
      for (let x = 0; x < width; x++) {
        const tile = tiles[z]![x]!;
        const h = tile.height;

        // Check right neighbor (x+1) - skip if both are water
        if (x < width - 1) {
          const neighbor = tiles[z]![x + 1]!;
          const nh = neighbor.height;
          if (h !== nh && !(h < 0 && nh < 0)) {
            const high = Math.max(h, nh);
            const low = Math.min(h, nh);
            const wallH = high - low;
            const color = h > nh ? tile.color : neighbor.color;
            const geo = new THREE.PlaneGeometry(tileSize, wallH);
            const mat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(x * tileSize + half, low + wallH / 2, z * tileSize);
            mesh.rotation.y = Math.PI / 2;
            this.group.add(mesh);
          }
        }

        // Check bottom neighbor (z+1) - skip if both are water
        if (z < height - 1) {
          const neighbor = tiles[z + 1]![x]!;
          const nh = neighbor.height;
          if (h !== nh && !(h < 0 && nh < 0)) {
            const high = Math.max(h, nh);
            const low = Math.min(h, nh);
            const wallH = high - low;
            const color = h > nh ? tile.color : neighbor.color;
            const geo = new THREE.PlaneGeometry(tileSize, wallH);
            const mat = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(x * tileSize, low + wallH / 2, z * tileSize + half);
            this.group.add(mesh);
          }
        }
      }
    }
  }

  private buildGrid(width: number, height: number, tileSize: number): THREE.LineSegments {
    const points: number[] = [];
    const half = tileSize / 2;

    for (let z = 0; z <= height; z++) {
      const zPos = z * tileSize - half;
      points.push(-half, 0.02, zPos);
      points.push((width - 1) * tileSize + half, 0.02, zPos);
    }

    for (let x = 0; x <= width; x++) {
      const xPos = x * tileSize - half;
      points.push(xPos, 0.02, -half);
      points.push(xPos, 0.02, (height - 1) * tileSize + half);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    const material = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 });
    return new THREE.LineSegments(geometry, material);
  }

  dispose() {
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    });
    this.group.clear();
    this.tileMeshes = [];
    this.gridLines = null;
    this.currentWidth = 0;
    this.currentHeight = 0;
  }
}
