import * as THREE from 'three';
import { CollisionMap } from '@engine/world/CollisionMap';

const MOVE_SPEED = 40;
const WATER_SPEED_MULT = 0.4;
const LERP_FACTOR = 0.15;
const PLAYER_BASE_Y = 4.5;

export class Player {
  readonly mesh: THREE.Mesh;
  private targetPosition: THREE.Vector3;
  private collisionMap: CollisionMap | null = null;

  constructor() {
    const geometry = new THREE.CapsuleGeometry(2, 5, 4, 8);
    const material = new THREE.MeshStandardMaterial({ color: 0xe07a5f });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.set(0, PLAYER_BASE_Y, 0);

    this.targetPosition = this.mesh.position.clone();
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  setPosition(x: number, z: number) {
    const tileH = this.collisionMap ? this.collisionMap.getTileHeight(x, z) : 0;
    const y = PLAYER_BASE_Y + tileH;
    this.mesh.position.set(x, y, z);
    this.targetPosition.set(x, y, z);
  }

  setCollisionMap(collisionMap: CollisionMap | null) {
    this.collisionMap = collisionMap;
  }

  update(delta: number, direction: { x: number; z: number }) {
    if (direction.x !== 0 || direction.z !== 0) {
      // Slow down in water
      let speed = MOVE_SPEED;
      if (this.collisionMap?.isWater(this.targetPosition.x, this.targetPosition.z)) {
        speed *= WATER_SPEED_MULT;
      }

      const newX = this.targetPosition.x + direction.x * speed * delta;
      const newZ = this.targetPosition.z + direction.z * speed * delta;

      if (this.collisionMap) {
        const curX = this.targetPosition.x;
        const curZ = this.targetPosition.z;
        const canX = this.collisionMap.canWalk(newX, curZ, curX, curZ);
        const canZ = this.collisionMap.canWalk(curX, newZ, curX, curZ);

        if (canX) this.targetPosition.x = newX;
        if (canZ) this.targetPosition.z = newZ;
      } else {
        this.targetPosition.x = newX;
        this.targetPosition.z = newZ;
      }
    }

    // Adjust Y based on tile height
    if (this.collisionMap) {
      const tileH = this.collisionMap.getTileHeight(this.targetPosition.x, this.targetPosition.z);
      this.targetPosition.y = PLAYER_BASE_Y + tileH;
    }

    this.mesh.position.lerp(this.targetPosition, LERP_FACTOR);
  }
}
