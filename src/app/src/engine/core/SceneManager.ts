import * as THREE from 'three';
import { GameScene } from '@engine/world/GameScene';
import { SceneStateData } from '@engine/state/SceneState';

export class SceneManager {
  private scenes = new Map<string, GameScene>();
  private states = new Map<string, SceneStateData>();
  private threeScene: THREE.Scene;
  private _current: GameScene | null = null;

  constructor(threeScene: THREE.Scene) {
    this.threeScene = threeScene;
  }

  get current(): GameScene | null {
    return this._current;
  }

  register(scene: GameScene) {
    this.scenes.set(scene.id, scene);
  }

  load(sceneId: string, fromSceneId?: string) {
    const next = this.scenes.get(sceneId);
    if (!next) {
      throw new Error(`Scene "${sceneId}" not registered`);
    }

    // Save and clear current scene
    if (this._current) {
      const savedState = this._current.saveState();
      if (savedState) {
        this.states.set(this._current.id, savedState);
      }
      this._current.clear(this.threeScene);
    }

    // Load or create state for the next scene
    let state = this.states.get(sceneId);
    if (!state) {
      state = next.buildInitialState();
    }
    state.visited = true;
    this.states.set(sceneId, state);

    // Populate and activate
    next.populate(this.threeScene, state);
    this._current = next;

    return next.getSpawnPoint(fromSceneId);
  }

  getState(sceneId: string): SceneStateData | undefined {
    return this.states.get(sceneId);
  }

  getAllStates(): Record<string, SceneStateData> {
    const result: Record<string, SceneStateData> = {};
    for (const [id, state] of this.states) {
      result[id] = state;
    }
    return result;
  }
}
