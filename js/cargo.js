// Physik (Rapier) und Verwaltung der Paletten im Laderaum.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PALLET, GOODS_BY_ID, dims } from './goods.js';
import { TRUCK, makePalletMesh } from './scene.js';

// Reibbeiwerte (Gleitreibung, Näherung in Anlehnung an EN 12195-1, Anhang B)
export const MU = {
  floor: 0.35, // Holzpalette auf Siebdruck-Boden
  matte: 0.6, // Antirutschmatte
  cargo: 0.45, // Karton/Folie untereinander
  wall: 0.3,
};
// Niederzurren: 2 Gurte, je ca. 500 daN Vorspannung (STF), beidseitig, Verluste eingerechnet
export const STRAP_FORCE = 13000; // N, zusätzliche Anpresskraft

const G = 9.81;

export async function createCargo(scene) {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 });
  world.timestep = 1 / 60;
  if (world.integrationParameters) world.integrationParameters.numSolverIterations = 8;

  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const { W, L, H } = TRUCK;
  const t = 0.5; // dicke unsichtbare Wände, damit nichts durchtunnelt
  const mk = (hx, hy, hz, x, y, z, mu) => world.createCollider(
    RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z)
      .setFriction(mu).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
    fixed,
  );
  mk(W / 2 + t, t, L / 2 + 6, 0, -t, 4, 1.0); // Boden (verlängert über die Rampe)
  mk(W / 2 + t, H, t, 0, H, -L / 2 - t, MU.wall); // Stirnwand
  mk(t, H, L / 2, -W / 2 - t, H, 0, MU.wall);
  mk(t, H, L / 2, W / 2 + t, H, 0, MU.wall);
  let rearWall = null;

  const pallets = [];
  let nextId = 1;

  function colliderFor(p) {
    const g = p.good;
    const C = RAPIER.CoefficientCombineRule.Min;
    if (g.shape === 'snowman') {
      // flacher, schwerer Schneesockel unten (steht stabil, Gurte und Matte wirken), darüber zwei Kugeln
      return [
        RAPIER.ColliderDesc.cylinder(0.07, 0.38).setTranslation(0, 0.07, 0).setMass(g.mass * 0.45).setFriction(p.matte ? MU.matte : MU.floor).setFrictionCombineRule(C).setRestitution(0.02),
        RAPIER.ColliderDesc.ball(0.38).setTranslation(0, 0.48, 0).setMass(g.mass * 0.35).setFriction(0.5).setFrictionCombineRule(C),
        RAPIER.ColliderDesc.ball(0.28).setTranslation(0, 1.08, 0).setMass(g.mass * 0.2).setFriction(0.5).setFrictionCombineRule(C),
      ];
    }
    if (g.base === 'none') {
      const d = dims(g);
      return [RAPIER.ColliderDesc.cuboid(d.w / 2, d.H / 2, d.l / 2).setTranslation(0, d.H / 2, 0).setMass(g.mass)
        .setFriction(p.matte ? MU.matte : (g.mu ?? MU.floor)).setFrictionCombineRule(C).setRestitution(0.05)];
    }
    const pal = RAPIER.ColliderDesc.cuboid(PALLET.w / 2, PALLET.h / 2, PALLET.l / 2)
      .setTranslation(0, PALLET.h / 2, 0)
      .setMass(PALLET.mass)
      .setFriction(p.matte ? MU.matte : MU.floor)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setRestitution(0.05);
    const load = RAPIER.ColliderDesc.cuboid(PALLET.w / 2 - 0.01, g.h / 2, PALLET.l / 2 - 0.01)
      .setTranslation(0, PALLET.h + g.h / 2, 0)
      .setMass(g.mass - PALLET.mass)
      .setFriction(MU.cargo)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setRestitution(0.05);
    return [pal, load];
  }

  function quatFor(rot) {
    return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot * Math.PI / 2);
  }

  // Beim Laden sind alle Paletten „eingefroren“ (kinematisch): Sie stehen genau da, wo sie
  // abgestellt wurden, und schubsen sich nicht gegenseitig um. Erst unfreeze() beim Losfahren
  // macht sie zu echten Physikkörpern – gepurzelt wird nur während der Fahrt.
  function add(goodId, { x = 0, y = 0, z = 0, rot = 0, matte = false, strap = false } = {}) {
    const good = GOODS_BY_ID[goodId];
    const q = quatFor(rot);
    const desc = RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(x, y, z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setCanSleep(true);
    const body = world.createRigidBody(desc);
    const p = { id: nextId++, good, body, colliders: [], rot, matte, strap, mesh: makePalletMesh(good) };
    p.colliders = colliderFor(p).map((d) => world.createCollider(d, body));
    // Schneemann: darf rutschen und sich drehen, aber nicht umkippen (war zu nervig)
    if (good.shape === 'snowman') body.setEnabledRotations(false, true, false, true);
    p.mesh.userData.palletId = p.id;
    p.mesh.traverse((o) => { o.userData.palletId = p.id; });
    scene.add(p.mesh);
    pallets.push(p);
    setMatte(p, matte);
    setStrap(p, strap);
    syncOne(p);
    return p;
  }

  function remove(p) {
    world.removeRigidBody(p.body);
    scene.remove(p.mesh);
    pallets.splice(pallets.indexOf(p), 1);
  }

  function clear() {
    while (pallets.length) remove(pallets[0]);
  }

  function setMatte(p, on) {
    p.matte = on;
    const base = p.good.mu ?? MU.floor;
    p.colliders[0].setFriction(on ? MU.matte : base);
    p.mesh.userData.matte.visible = on;
  }
  function setStrap(p, on) {
    p.strap = on;
    p.mesh.userData.straps.visible = on;
  }

  // Aktuelle Vierteldrehung aus der Lage des Körpers
  function rotOf(p) {
    const r = p.body.rotation();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w), 'YXZ');
    return ((Math.round(e.y / (Math.PI / 2)) % 2) + 2) % 2;
  }

  // Grundriss und Höhen (vereinfachend: aufrecht stehend angenommen)
  function box(p, override) {
    const tr = override?.pos ?? p.body.translation();
    const rot = override?.rot ?? rotOf(p);
    const d = dims(p.good);
    const hx = rot ? d.l / 2 : d.w / 2;
    const hz = rot ? d.w / 2 : d.l / 2;
    return {
      minX: tr.x - hx, maxX: tr.x + hx, minZ: tr.z - hz, maxZ: tr.z + hz,
      bottom: tr.y, top: tr.y + d.H, hx, hz,
    };
  }

  function upness(p) {
    const r = p.body.rotation();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w));
    return up.y;
  }

  function makeKinematic(p) {
    p.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
  }
  function moveKinematic(p, pos, rot) {
    const q = quatFor(rot);
    p.body.setNextKinematicTranslation(pos);
    p.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
  }
  function dropAt(p, pos, rot) {
    const q = quatFor(rot);
    p.rot = rot;
    p.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    p.body.setTranslation(pos, true);
    p.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  function unfreeze() {
    for (const p of pallets) {
      p.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      p.body.wakeUp();
    }
  }

  // tatsächliche Ausdehnung nach hinten (Richtung Tür), aus den echten Ecken
  function maxZ(p) {
    const tr = p.body.translation(), r = p.body.rotation();
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const v = new THREE.Vector3();
    let m = -Infinity;
    const d = dims(p.good);
    for (const x of [-d.w / 2, d.w / 2]) for (const y of [0, d.H]) for (const z of [-d.l / 2, d.l / 2]) {
      v.set(x, y, z).applyQuaternion(q);
      m = Math.max(m, tr.z + v.z);
    }
    return m;
  }

  function setRearWall(on) {
    if (on && !rearWall) {
      rearWall = world.createCollider(
        RAPIER.ColliderDesc.cuboid(W / 2 + t, H, t).setTranslation(0, H, L / 2 + t)
          .setFriction(MU.wall).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
        fixed,
      );
    } else if (!on && rearWall) {
      world.removeCollider(rearWall, true);
      rearWall = null;
    }
  }

  function setGravity(v) {
    world.gravity = v;
    for (const p of pallets) p.body.wakeUp();
  }

  function syncOne(p) {
    const tr = p.body.translation();
    const r = p.body.rotation();
    p.mesh.position.set(tr.x, tr.y, tr.z);
    p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
  }

  function step() {
    world.step();
    for (const p of pallets) syncOne(p);
  }

  function snapshot() {
    return pallets.map((p) => {
      const tr = p.body.translation();
      return { good: p.good.id, x: +tr.x.toFixed(3), y: +tr.y.toFixed(3), z: +tr.z.toFixed(3), rot: rotOf(p), matte: p.matte, strap: p.strap };
    });
  }

  function restore(list) {
    clear();
    for (const s of list) {
      if (!GOODS_BY_ID[s.good]) continue;
      add(s.good, { x: s.x, y: Math.max(0, s.y), z: s.z, rot: s.rot, matte: s.matte, strap: s.strap });
    }
  }

  return {
    world, pallets, add, remove, clear, setMatte, setStrap, rotOf, box, upness,
    makeKinematic, moveKinematic, dropAt, unfreeze, maxZ, setRearWall, setGravity, step, snapshot, restore,
    byId: (id) => pallets.find((p) => p.id === id),
    syncAll: () => pallets.forEach(syncOne),
  };
}
