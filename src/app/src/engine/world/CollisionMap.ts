import { MapData, MapObject } from './MapData';

const MAX_STEP_HEIGHT = 2;
const WATER_BLOCK_DEPTH = -5;

export class CollisionMap {
  private walkable: boolean[][];
  private heights: number[][];
  private solidObjects: MapObject[];
  private width: number;
  private height: number;
  private tileSize: number;

  constructor(mapData: MapData) {
    this.width = mapData.width;
    this.height = mapData.height;
    this.tileSize = mapData.tileSize;
    this.walkable = mapData.tiles.map((row) => row.map((t) => t.walkable));
    this.heights = mapData.tiles.map((row) => row.map((t) => t.height));
    this.solidObjects = mapData.objects.filter((o) => o.solid);
  }

  canWalk(worldX: number, worldZ: number, fromWorldX?: number, fromWorldZ?: number): boolean {
    const tileX = Math.round(worldX / this.tileSize);
    const tileZ = Math.round(worldZ / this.tileSize);

    if (tileX < 0 || tileX >= this.width || tileZ < 0 || tileZ >= this.height) {
      return false;
    }

    if (!this.walkable[tileZ]![tileX]!) return false;

    const targetH = this.heights[tileZ]![tileX]!;

    // Deep water blocks
    if (targetH < WATER_BLOCK_DEPTH) return false;

    // Check height step from current tile
    if (fromWorldX !== undefined && fromWorldZ !== undefined) {
      const fromTX = Math.round(fromWorldX / this.tileSize);
      const fromTZ = Math.round(fromWorldZ / this.tileSize);
      if (fromTX >= 0 && fromTX < this.width && fromTZ >= 0 && fromTZ < this.height) {
        const fromH = this.heights[fromTZ]![fromTX]!;
        if (targetH - fromH > MAX_STEP_HEIGHT) return false;
      }
    }

    // Check solid objects
    for (const obj of this.solidObjects) {
      const objTX = Math.floor(obj.x);
      const objTZ = Math.floor(obj.z);
      if (objTX === tileX && objTZ === tileZ) return false;
    }

    return true;
  }

  getTileHeight(worldX: number, worldZ: number): number {
    const tileX = Math.round(worldX / this.tileSize);
    const tileZ = Math.round(worldZ / this.tileSize);
    if (tileX < 0 || tileX >= this.width || tileZ < 0 || tileZ >= this.height) return 0;
    return this.heights[tileZ]![tileX]!;
  }

  isWater(worldX: number, worldZ: number): boolean {
    const h = this.getTileHeight(worldX, worldZ);
    return h < 0 && h >= WATER_BLOCK_DEPTH;
  }
}
