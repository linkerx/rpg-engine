// Generate a demo map with mountains, paths, and a castle labyrinth
const W = 64;
const H = 64;
const TILE_SIZE = 8;
const WALL_HEIGHT = 24;

const tiles = [];
for (let z = 0; z < H; z++) {
  const row = [];
  for (let x = 0; x < W; x++) {
    row.push({ color: '#3a5a40', walkable: true, height: 0 });
  }
  tiles.push(row);
}

function setTile(x, z, color, height, walkable = true) {
  if (x >= 0 && x < W && z >= 0 && z < H) {
    tiles[z][x] = { color, walkable, height };
  }
}

function fillRect(x1, z1, x2, z2, color, height, walkable = true) {
  for (let z = z1; z <= z2; z++) {
    for (let x = x1; x <= x2; x++) {
      setTile(x, z, color, height, walkable);
    }
  }
}

function fillCircle(cx, cz, r, color, height, walkable = true) {
  for (let z = cz - r; z <= cz + r; z++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dist = Math.sqrt((x - cx) ** 2 + (z - cz) ** 2);
      if (dist <= r) {
        setTile(x, z, color, height, walkable);
      }
    }
  }
}

// Helper: draw a wall line (non-walkable tiles) with a thickness of 1
function wallH(x1, x2, z) {
  fillRect(x1, z, x2, z, '#6B6B6B', 0, false);
}
function wallV(x, z1, z2) {
  fillRect(x, z1, x, z2, '#6B6B6B', 0, false);
}
// Helper: clear a gap (walkable stone floor)
function gap(x, z, w = 1, h = 1) {
  fillRect(x, z, x + w - 1, z + h - 1, '#4a4a4a', 0, true);
}

// === MOUNTAIN 1 (top-right) - gradual rise ===
fillCircle(50, 12, 9, '#5a7a50', 2);
fillCircle(50, 12, 7, '#6a8a55', 4);
fillCircle(50, 12, 5, '#7a9a60', 6);
fillCircle(50, 12, 3, '#8aaa65', 8);
fillCircle(50, 12, 1, '#9aba70', 10);

// Path up mountain 1 (south side)
for (let i = -1; i <= 1; i++) {
  setTile(50 + i, 21, '#8B7355', 1);
  setTile(50 + i, 20, '#8B7355', 2);
}
for (let z = 19; z >= 17; z--) {
  setTile(50, z, '#8B7355', 4);
  setTile(51, z, '#8B7355', 4);
}
for (let z = 16; z >= 14; z--) {
  setTile(50, z, '#8B7355', 6);
  setTile(51, z, '#8B7355', 6);
}
setTile(50, 13, '#8B7355', 8);
setTile(51, 13, '#8B7355', 8);

// === MOUNTAIN 2 (bottom-left) ===
fillCircle(12, 52, 8, '#5a7a50', 2);
fillCircle(12, 52, 6, '#6a8a55', 4);
fillCircle(12, 52, 4, '#7a9a60', 6);
fillCircle(12, 52, 2, '#8aaa65', 8);

// Path up mountain 2 (east side)
for (let i = -1; i <= 1; i++) {
  setTile(20, 52 + i, '#8B7355', 1);
  setTile(19, 52 + i, '#8B7355', 2);
}

// === LAKE (top-left) - negative heights ===
fillCircle(12, 14, 6, '#2E4057', -2);
fillCircle(12, 14, 4, '#1a3050', -4);
fillCircle(12, 14, 2, '#0f2040', -6);

// Sand around lake
for (let z = 7; z <= 21; z++) {
  for (let x = 5; x <= 19; x++) {
    const dist = Math.sqrt((x - 12) ** 2 + (z - 14) ** 2);
    if (dist > 6 && dist <= 7.5) {
      setTile(x, z, '#C2B280', 0);
    }
  }
}

// =============================================================
// === CASTLE LABYRINTH (centered, 32x32) ======================
// =============================================================
const labX = 16; // centered: (64-32)/2 = 16
const labZ = 16;
const labW = 32;
const labH = 32;
const COR = 6; // corridor width

// Stone floor for entire castle area
fillRect(labX, labZ, labX + labW - 1, labZ + labH - 1, '#4a4a4a', 0);

// --- Outer walls (1 tile thick) ---
wallH(labX, labX + labW - 1, labZ);           // north
wallH(labX, labX + labW - 1, labZ + labH - 1); // south
wallV(labX, labZ, labZ + labH - 1);            // west
wallV(labX + labW - 1, labZ, labZ + labH - 1); // east

// --- Entrances (6-tile wide gaps) ---
// South entrance (centered)
const southGapStart = labX + Math.floor((labW - COR) / 2);
gap(southGapStart, labZ + labH - 1, COR, 1);

// North exit
const northGapStart = labX + Math.floor((labW - COR) / 2);
gap(northGapStart, labZ, COR, 1);

// East entrance
const eastGapStart = labZ + Math.floor((labH - COR) / 2);
gap(labX + labW - 1, eastGapStart, 1, COR);

// West entrance
const westGapStart = labZ + Math.floor((labH - COR) / 2);
gap(labX, westGapStart, 1, COR);

// --- Internal walls creating corridors of ~6 tiles wide ---
// The castle interior is 30x30 (inside the outer walls).
// We'll create a maze with wide corridors.

const iX = labX + 1; // interior start x
const iZ = labZ + 1; // interior start z
const iW = labW - 2; // interior width = 30
const iH = labH - 2; // interior height = 30

// Horizontal wall 1: from west wall, leaving a gap on the right
// At z = iZ + 7 (row 8 inside)
const hw1z = labZ + 8;
wallH(labX + 1, labX + labW - 1 - COR, hw1z);
// Gap already open on the right side

// Horizontal wall 2: from east wall, leaving a gap on the left
// At z = iZ + 15 (row 16 inside)
const hw2z = labZ + 16;
wallH(labX + COR, labX + labW - 2, hw2z);
// Gap already open on the left side

// Horizontal wall 3: from west wall, leaving gap on right
const hw3z = labZ + 24;
wallH(labX + 1, labX + labW - 1 - COR, hw3z);

// Vertical wall 1: from north wall down, between hw1 and hw2, with gap
const vw1x = labX + 10;
wallV(vw1x, labZ + 1, hw1z - 1);
// Gap at bottom of this wall (already stops at hw1z-1)

// Vertical wall 2: between hw1 and hw2, from hw1 down to hw2
const vw2x = labX + 22;
wallV(vw2x, hw1z + 1, hw2z - 1);
// Add a gap in the middle
gap(vw2x, hw1z + 1 + Math.floor((hw2z - hw1z - 2) / 2), 1, COR);

// Vertical wall 3: from hw2 down to hw3
const vw3x = labX + 10;
wallV(vw3x, hw2z + 1, hw3z - 1);
// Gap in the middle
gap(vw3x, hw2z + 1 + Math.floor((hw3z - hw2z - 2) / 2), 1, COR);

// Vertical wall 4: from hw3 down to south wall
const vw4x = labX + 22;
wallV(vw4x, hw3z + 1, labZ + labH - 2);
// Gap in the middle
gap(vw4x, hw3z + 1 + Math.floor((labZ + labH - 2 - hw3z - 1) / 2), 1, COR);

// Extra small walls to make it more interesting
// Small wall in top-left room
const sw1z = labZ + 4;
wallH(labX + 1, labX + 5, sw1z);

// Small wall in middle-right area
const sw2x = labX + labW - 6;
wallV(sw2x, hw1z + 2, hw1z + 5);

// Small wall in bottom-left area
wallH(labX + 2, labX + 7, hw3z + 4);

// Inner chamber walls (center of castle, between hw1z and hw2z)
const chX = labX + 13;
const chZ = hw1z + 2;
const chW = 6;
const chH = 5;
// Chamber walls
wallH(chX, chX + chW - 1, chZ);
wallH(chX, chX + chW - 1, chZ + chH - 1);
wallV(chX, chZ, chZ + chH - 1);
wallV(chX + chW - 1, chZ, chZ + chH - 1);
// Chamber entrance (south, centered)
gap(chX + 2, chZ + chH - 1, 2, 1);

// === DIRT ROADS connecting areas ===
// Main east-west road
for (let x = 0; x < W; x++) {
  setTile(x, 31, '#8B7355', 0);
  setTile(x, 32, '#8B7355', 0);
  setTile(x, 33, '#8B7355', 0);
}
// Main north-south road
for (let z = 0; z < H; z++) {
  setTile(31, z, '#8B7355', 0);
  setTile(32, z, '#8B7355', 0);
  setTile(33, z, '#8B7355', 0);
}

// Road to mountain 1 (top-right)
for (let x = 34; x <= 50; x++) {
  setTile(x, 22, '#8B7355', 0);
  setTile(x, 23, '#8B7355', 0);
}

// Road to mountain 2 (bottom-left)
for (let z = 34; z <= 52; z++) {
  setTile(22, z, '#8B7355', 0);
  setTile(23, z, '#8B7355', 0);
}

// Road to lake (top-left)
for (let x = 12; x <= 30; x++) {
  setTile(x, 22, '#8B7355', 0);
  setTile(x, 23, '#8B7355', 0);
}

// === OBJECTS ===
const objects = [];
let objId = 0;

// Place wall objects on all non-walkable castle tiles
for (let z = labZ; z < labZ + labH; z++) {
  for (let x = labX; x < labX + labW; x++) {
    const tile = tiles[z][x];
    if (!tile.walkable) {
      objects.push({
        id: `wall-${objId++}`,
        type: 'wall',
        x, z,
        color: '#6B6B6B',
        height: WALL_HEIGHT,
        solid: true,
      });
    }
  }
}

// Trees along roads
const treeSpots = [];
for (let x = 2; x < 60; x += 4) {
  if (x >= labX - 1 && x <= labX + labW) continue;
  treeSpots.push([x, 29]);
  treeSpots.push([x, 35]);
}
for (let z = 2; z < 60; z += 4) {
  if (z >= labZ - 1 && z <= labZ + labH) continue;
  treeSpots.push([29, z]);
  treeSpots.push([35, z]);
}
for (const [tx, tz] of treeSpots) {
  objects.push({
    id: `tree-${objId++}`,
    type: 'tree',
    x: tx, z: tz,
    color: '#2d5a27',
    height: 12,
    solid: true,
  });
}

// Rocks scattered
const rockPositions = [
  [44, 8], [56, 14], [48, 18], [54, 5],
  [5, 48], [18, 56], [8, 58], [3, 42],
  [58, 50], [55, 58], [60, 42],
];
for (const [rx, rz] of rockPositions) {
  objects.push({
    id: `rock-${objId++}`,
    type: 'rock',
    x: rx, z: rz,
    color: '#888888',
    height: 6,
    solid: true,
  });
}

const mapData = {
  id: 'demo-heights',
  name: 'Mountain & Castle',
  width: W,
  height: H,
  tileSize: TILE_SIZE,
  tiles,
  objects,
  portals: [],
  spawns: {
    default: { x: 32, z: 58 },
  },
};

const fs = require('fs');
const out = JSON.stringify(mapData, null, 2);
fs.writeFileSync('/apps/igneo/rpg-project/demo-heights.json', out);
console.log(`Map generated: ${W}x${H}, ${objects.length} objects, saved to demo-heights.json`);
