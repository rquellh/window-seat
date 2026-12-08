import type { Mesh, Object3D, Points } from 'three';

function isDrawn(object: Object3D): object is Mesh | Points {
  return 'geometry' in object;
}

/** Frees the shapes and materials of everything in a group. Textures, which may be shared, are left alone. */
export function disposeGroup(group: Object3D): void {
  group.traverse((object) => {
    if (isDrawn(object)) {
      object.geometry.dispose();
      for (const material of [object.material].flat()) {
        material.dispose();
      }
    }
  });
}
