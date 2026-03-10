import * as THREE from 'three';
import { createIsometricCamera, updateCameraTarget } from './IsometricCamera';
import { SceneManager } from './SceneManager';
import { Player } from '@engine/entities/Player';
import { InputManager } from '@engine/input/InputManager';
import { FieldScene } from '@engine/world/scenes/FieldScene';

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private player: Player;
  private input: InputManager;
  private sceneManager: SceneManager;
  private animationFrameId: number | null = null;
  private clock: THREE.Clock;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setClearColor(0x1a1a2e);

    this.scene = new THREE.Scene();

    const rect = canvas.getBoundingClientRect();
    this.camera = createIsometricCamera(rect.width, rect.height);

    this.player = new Player();
    this.scene.add(this.player.mesh);

    this.sceneManager = new SceneManager(this.scene);
    this.sceneManager.register(new FieldScene());

    const spawn = this.sceneManager.load('field');
    this.player.setPosition(spawn.x, spawn.z);

    this.input = new InputManager();
    this.clock = new THREE.Clock();

    this.handleResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  start() {
    this.input.attach();
    this.clock.start();
    this.loop();
  }

  stop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.input.detach();
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }

  private loop = () => {
    this.animationFrameId = requestAnimationFrame(this.loop);

    const delta = this.clock.getDelta();

    this.sceneManager.current?.update(delta);
    this.player.update(delta, this.input.getDirection());
    updateCameraTarget(this.camera, this.player.position);

    this.renderer.render(this.scene, this.camera);
  };

  private handleResize() {
    const canvas = this.renderer.domElement;
    const parent = canvas.parentElement;
    if (!parent) return;

    const width = parent.clientWidth;
    const height = parent.clientHeight;

    this.renderer.setSize(width, height);

    const viewSize = 12;
    const aspect = width / height;
    this.camera.left = -viewSize * aspect;
    this.camera.right = viewSize * aspect;
    this.camera.top = viewSize;
    this.camera.bottom = -viewSize;
    this.camera.updateProjectionMatrix();
  }
}
