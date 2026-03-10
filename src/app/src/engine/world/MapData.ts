export interface TileData {
  color: string;
  walkable: boolean;
  height: number;
}

export interface MapObject {
  id: string;
  type: string;
  x: number;
  z: number;
  color: string;
  height: number;
  solid: boolean;
}

export interface Portal {
  x: number;
  z: number;
  targetScene: string;
  targetSpawn: string;
}

export interface SpawnPoint {
  x: number;
  z: number;
}

export interface MapData {
  id: string;
  name: string;
  width: number;
  height: number;
  tileSize: number;
  tiles: TileData[][];
  objects: MapObject[];
  portals: Portal[];
  spawns: Record<string, SpawnPoint>;
}

export function createEmptyMap(
  id: string,
  width: number,
  height: number,
  name: string = 'New Map',
  baseColor: string = '#3a5a40',
): MapData {
  const tiles: TileData[][] = [];
  for (let z = 0; z < height; z++) {
    const row: TileData[] = [];
    for (let x = 0; x < width; x++) {
      row.push({ color: baseColor, walkable: true, height: 0 });
    }
    tiles.push(row);
  }

  return {
    id,
    name,
    width,
    height,
    tileSize: 8,
    tiles,
    objects: [],
    portals: [],
    spawns: {
      default: { x: Math.floor(width / 2), z: Math.floor(height / 2) },
    },
  };
}
