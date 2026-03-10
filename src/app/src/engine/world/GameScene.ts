import * as THREE from 'three';
import { SceneStateData } from '@engine/state/SceneState';

export interface SpawnPoint {
  x: number;
  z: number;
}

export abstract class GameScene {
  readonly id: string;
  protected objects: THREE.Object3D[] = [];

  constructor(id: string) {
    this.id = id;
  }

  abstract buildInitialState(): SceneStateData;

  abstract populate(threeScene: THREE.Scene, state: SceneStateData): void;

  abstract update(delta: number): void;

  abstract getSpawnPoint(fromSceneId?: string): SpawnPoint;

  saveState(): SceneStateData | null {
    return null;
  }

  clear(threeScene: THREE.Scene) {
    for (const obj of this.objects) {
      threeScene.remove(obj);
    }
    this.objects = [];
  }
}
