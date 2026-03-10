import * as THREE from 'three';
import { GameScene, SpawnPoint } from '@engine/world/GameScene';
import { SceneStateData } from '@engine/state/SceneState';
import { createWorldGrid } from '@engine/world/WorldGrid';

export class FieldScene extends GameScene {
  constructor() {
    super('field');
  }

  buildInitialState(): SceneStateData {
    return {
      visited: false,
      entities: [],
    };
  }

  populate(threeScene: THREE.Scene, _state: SceneStateData) {
    const grid = createWorldGrid(10, 10);
    this.objects.push(grid);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(10, 20, 10);
    this.objects.push(ambientLight, dirLight);

    for (const obj of this.objects) {
      threeScene.add(obj);
    }
  }

  update(_delta: number) {
    // No scene-specific logic yet
  }

  getSpawnPoint(_fromSceneId?: string): SpawnPoint {
    return { x: 4.5, z: 4.5 };
  }
}
