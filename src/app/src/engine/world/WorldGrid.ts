import * as THREE from 'three';

export function createWorldGrid(
  cols: number,
  rows: number,
  tileSize: number = 1,
): THREE.Group {
  const group = new THREE.Group();

  // Ground plane
  const planeGeometry = new THREE.PlaneGeometry(
    cols * tileSize,
    rows * tileSize,
  );
  const planeMaterial = new THREE.MeshStandardMaterial({
    color: 0x3a5a40,
    side: THREE.DoubleSide,
  });
  const plane = new THREE.Mesh(planeGeometry, planeMaterial);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(
    (cols * tileSize) / 2 - tileSize / 2,
    0,
    (rows * tileSize) / 2 - tileSize / 2,
  );
  group.add(plane);

  // Grid lines
  const gridHelper = new THREE.GridHelper(
    Math.max(cols, rows) * tileSize,
    Math.max(cols, rows),
    0x2d4a30,
    0x2d4a30,
  );
  gridHelper.position.set(
    (cols * tileSize) / 2 - tileSize / 2,
    0.01,
    (rows * tileSize) / 2 - tileSize / 2,
  );
  group.add(gridHelper);

  return group;
}
