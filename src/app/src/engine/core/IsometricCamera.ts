import * as THREE from 'three';

const ISO_ANGLE_Y = Math.PI / 4; // 45 degrees
const ISO_ANGLE_X = Math.atan(Math.sin(ISO_ANGLE_Y)); // ~35.26 degrees (true isometric)
const CAMERA_DISTANCE = 500;

export function createIsometricCamera(
  width: number,
  height: number,
): THREE.OrthographicCamera {
  const viewSize = 12;
  const aspect = width / height;

  const camera = new THREE.OrthographicCamera(
    -viewSize * aspect,
    viewSize * aspect,
    viewSize,
    -viewSize,
    0.1,
    2000,
  );

  // Position camera at isometric angle
  camera.position.set(CAMERA_DISTANCE, CAMERA_DISTANCE, CAMERA_DISTANCE);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = ISO_ANGLE_Y;
  camera.rotation.x = -ISO_ANGLE_X;

  camera.lookAt(0, 0, 0);

  return camera;
}

const _offset = new THREE.Vector3();

export function updateCameraTarget(
  camera: THREE.OrthographicCamera,
  target: THREE.Vector3,
) {
  _offset.set(CAMERA_DISTANCE, CAMERA_DISTANCE, CAMERA_DISTANCE);
  camera.position.copy(target).add(_offset);
  camera.lookAt(target);
}
