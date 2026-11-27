// 3D-Modelle von Kenney (www.kenney.nl), Lizenz CC0 – siehe models/LICENSE-*.txt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const H = 'models/holiday/', C = 'models/car/';
const LIST = {
  tree: H + 'tree.glb', treeSnowA: H + 'tree-snow-a.glb', treeSnowB: H + 'tree-snow-b.glb', treeSnowC: H + 'tree-snow-c.glb',
  treeDecorated: H + 'tree-decorated-snow.glb', reindeer: H + 'reindeer.glb', lantern: H + 'lantern.glb',
  rocksL: H + 'rocks-large.glb', rocksM: H + 'rocks-medium.glb', rocksS: H + 'rocks-small.glb',
  snowPile: H + 'snow-pile.glb', snowFlat: H + 'snow-flat-large.glb', snowman: H + 'snowman.glb', snowmanHat: H + 'snowman-hat.glb',
  bench: H + 'bench.glb', wreath: H + 'wreath-decorated.glb', lights: H + 'lights-colored.glb', candyCane: H + 'candy-cane-red.glb',
  presentACube: H + 'present-a-cube.glb', presentARect: H + 'present-a-rectangle.glb', presentARound: H + 'present-a-round.glb',
  presentBCube: H + 'present-b-cube.glb', presentBRect: H + 'present-b-rectangle.glb', presentBRound: H + 'present-b-round.glb',
  sled: H + 'sled.glb', sledLong: H + 'sled-long.glb',
  cabinWall: H + 'cabin-wall.glb', cabinWindowA: H + 'cabin-window-a.glb', cabinWindowB: H + 'cabin-window-b.glb',
  cabinDoorway: H + 'cabin-doorway.glb', cabinDoor: H + 'cabin-door-rotate.glb', cabinCorner: H + 'cabin-corner.glb',
  cabinWallRoof: H + 'cabin-wall-roof.glb', cabinWallRoofCenter: H + 'cabin-wall-roof-center.glb',
  cabinRoof: H + 'cabin-roof-snow.glb', cabinRoofPoint: H + 'cabin-roof-snow-point.glb', cabinRoofChimney: H + 'cabin-roof-snow-chimney.glb',
  cabinWallWreath: H + 'cabin-wall-wreath.glb',
  truck: C + 'delivery-flat.glb', wheelTruck: C + 'wheel-truck.glb',
};

const store = {};

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const keys = Object.keys(LIST);
  let done = 0;
  await Promise.all(keys.map(async (k) => {
    const g = await loader.loadAsync(LIST[k]);
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      // Kenney-Texturen sind Farbpaletten: scharf statt verwaschen
      const map = o.material.map;
      if (map) { map.magFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace; }
      o.material.roughness = 0.75;
      o.material.metalness = 0;
    });
    store[k] = g.scene;
    onProgress?.(++done / keys.length);
  }));
}

// unabhängige Kopie (Geometrie und Material werden geteilt)
export function model(key) {
  return store[key].clone(true);
}

// erstes Mesh eines Modells – für InstancedMesh (Bäume, Steine …)
export function meshOf(key) {
  let m = null;
  store[key].traverse((o) => { if (!m && o.isMesh) m = o; });
  return m;
}
