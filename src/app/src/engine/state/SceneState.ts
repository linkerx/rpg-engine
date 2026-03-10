export interface EntityState {
  id: string;
  type: string;
  position: { x: number; y: number; z: number };
  dead?: boolean;
  hp?: number;
  [key: string]: unknown;
}

export interface SceneStateData {
  entities: EntityState[];
  visited: boolean;
}
