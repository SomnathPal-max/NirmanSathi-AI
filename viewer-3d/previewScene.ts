import * as THREE from 'three';

const PREFERRED_MIME_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4'
];

/** Checks whether the current browser supports canvas stream recording. */
export function supportsCanvasRecording(canvas: HTMLCanvasElement | null): boolean {
  return Boolean(
    canvas &&
      typeof canvas.captureStream === 'function' &&
      typeof MediaRecorder !== 'undefined'
  );
}

/** Selects the first video MIME type supported by MediaRecorder in this browser. */
export function pickSupportedVideoMimeType(
  isTypeSupported: (mime: string) => boolean = (mime) =>
    typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)
): string | null {
  for (const mime of PREFERRED_MIME_TYPES) {
    if (isTypeSupported(mime)) {
      return mime;
    }
  }
  return null;
}

/** Builds a minimal deterministic 3D room mesh group (4m x 3m x 3m) for Day 0 canvas verification. */
export function buildDay0TestRoom(): THREE.Group {
  const group = new THREE.Group();

  const floorGeo = new THREE.BoxGeometry(4, 0.15, 3);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, 0.075, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc });

  // Back wall (4m wide, 3m high)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 0.2), wallMat);
  backWall.position.set(0, 1.5, -1.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Left wall with 1.2m x 1.2m window opening split into sill + lintel + piers
  const leftPier1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.9), wallMat);
  leftPier1.position.set(-2, 1.5, -1.05);
  const leftPier2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.9), wallMat);
  leftPier2.position.set(-2, 1.5, 1.05);
  const leftSill = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 1.2), wallMat);
  leftSill.position.set(-2, 0.45, 0);
  const leftLintel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 1.2), wallMat);
  leftLintel.position.set(-2, 2.55, 0);
  group.add(leftPier1, leftPier2, leftSill, leftLintel);

  // Right wall
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 3), wallMat);
  rightWall.position.set(2, 1.5, 0);
  rightWall.castShadow = true;
  group.add(rightWall);

  // Front wall with 1.0m x 2.1m door opening
  const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3, 0.2), wallMat);
  frontLeft.position.set(-1.25, 1.5, 1.5);
  const frontRight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3, 0.2), wallMat);
  frontRight.position.set(1.25, 1.5, 1.5);
  const frontLintel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.2), wallMat);
  frontLintel.position.set(0, 2.55, 1.5);
  group.add(frontLeft, frontRight, frontLintel);

  return group;
}
