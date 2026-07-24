/**
 * VANTAGE UAV · procedural 3D airframes (Three.js)
 * ────────────────────────────────────────────────
 * Every model returns a THREE.Group with:
 *   .userData.props   → array of spinner meshes (rotate around local Y or X)
 *   .userData.rotorAxis → 'y' (lift rotors) | 'x' (puller/pusher props)
 * Scale ≈ 1 unit = 1 m on-screen (scaled by the overlay renderer).
 */
/* global THREE */

const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.35, ...opts });
const DARK = 0x21262e, CARBON = 0x2b2f36;

function bladeDisc(r, color = 0x1a1d22, opacity = 0.35) {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.012, 0.06), M(color));
  const blade2 = blade.clone(); blade2.rotation.y = Math.PI / 2;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.008, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity }));
  g.add(blade, blade2, disc);
  return g;
}

function motor(r = 0.06, h = 0.07, color = DARK) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.9, h, 12), M(color, { metalness: 0.6 }));
}

function multirotor({ arms, span, bodyColor, accentColor, body = 'box', extras }) {
  const g = new THREE.Group(); const props = [];
  const core = body === 'dome'
    ? new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), M(bodyColor))
    : new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), M(bodyColor));
  if (body === 'dome') core.scale.set(1.25, 0.6, 1.55);
  g.add(core);
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + Math.PI / arms;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(span, 0.045, 0.07), M(CARBON));
    arm.position.set(Math.cos(a) * span / 2, 0.02, Math.sin(a) * span / 2);
    arm.rotation.y = -a;
    g.add(arm);
    const mx = Math.cos(a) * span, mz = Math.sin(a) * span;
    const mo = motor(); mo.position.set(mx, 0.07, mz); g.add(mo);
    const p = bladeDisc(0.26, accentColor || 0x1a1d22);
    p.position.set(mx, 0.12, mz); g.add(p); props.push(p);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), M(DARK));
    leg.position.set(mx * 0.55, -0.13, mz * 0.55); g.add(leg);
  }
  if (extras) extras(g);
  g.userData.props = props; g.userData.rotorAxis = 'y';
  return g;
}

function gimbalCam(g, color = 0x111418) {
  const cam = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), M(color, { metalness: 0.7 }));
  cam.position.set(0, -0.16, 0.16); g.add(cam);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), M(0x0a4ec2, { emissive: 0x0a4ec2, emissiveIntensity: 0.6 }));
  lens.rotation.x = Math.PI / 2; lens.position.set(0, -0.16, 0.25); g.add(lens);
}

/* ── the fleet ────────────────────────────────────────────────── */
export const BUILDERS = {

  colibri: () => multirotor({
    arms: 4, span: 0.62, bodyColor: 0xf2f4f7, body: 'dome',
    extras: (g) => gimbalCam(g),
  }),

  viper: () => multirotor({
    arms: 4, span: 0.5, bodyColor: 0xe8590c, accentColor: 0xe8590c,
    extras: (g) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.3), M(0xe8590c));
      fin.position.set(0, 0.14, -0.12); g.add(fin);
    },
  }),

  phantomfpv: () => multirotor({
    arms: 4, span: 0.54, bodyColor: 0x343a40,
    extras: (g) => {
      const cam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), M(0x111418));
      cam.rotation.x = -0.5; cam.position.set(0, 0.1, 0.24); g.add(cam);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), M(0xd0342c));
      ant.rotation.x = 0.6; ant.position.set(0, 0.16, -0.22); g.add(ant);
    },
  }),

  atlas: () => multirotor({
    arms: 6, span: 0.8, bodyColor: 0xf5b301,
    extras: (g) => {
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.3), M(0x8a5a00));
      cargo.position.y = -0.34; g.add(cargo);
      for (const sx of [-0.12, 0.12]) for (const sz of [-0.12, 0.12]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 4), M(0x333333));
        rope.position.set(sx, -0.2, sz); g.add(rope);
      }
    },
  }),

  titan: () => multirotor({
    arms: 8, span: 0.95, bodyColor: 0xced4da,
    extras: (g) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 32), M(CARBON));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; g.add(ring);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 14), M(0x1864ab));
      tank.position.y = -0.26; g.add(tank);
    },
  }),

  ghost: () => multirotor({
    arms: 4, span: 0.66, bodyColor: 0x555b62, body: 'dome',
    extras: (g) => {
      gimbalCam(g, 0x0c0e11);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.34), M(0x484e55));
      plate.position.y = 0.12; g.add(plate);
    },
  }),

  talon: () => multirotor({
    arms: 4, span: 0.7, bodyColor: 0x2f3b30,
    extras: (g) => {
      for (const sx of [-0.28, 0.28]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 10), M(0x1c231d));
        pod.rotation.x = Math.PI / 2; pod.position.set(sx, -0.1, 0.05); g.add(pod);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), M(0x666666, { metalness: 0.8 }));
        tip.rotation.x = Math.PI / 2; tip.position.set(sx, -0.1, 0.3); g.add(tip);
      }
    },
  }),

  /* helicopter drones — single main rotor + tail rotor */
  scout: () => heli(0xe9ecef, 0x1864ab),
  medevac: () => heli(0xffffff, 0xd0342c, true),

  /* fixed-wing */
  albatros: () => fixedwing({ wing: 2.2, fuse: 1.3, color: 0xf1f3f5, accent: 0x1864ab, pusher: false }),
  condor: () => fixedwing({ wing: 2.8, fuse: 1.7, color: 0xadb5bd, accent: 0x495057, pusher: true, sensor: true, hardpoints: true }),

  /* powered-lift VTOL tiltrotor */
  pegasus: () => {
    const g = new THREE.Group(); const props = [];
    const fuseGeom = THREE.CapsuleGeometry
      ? new THREE.CapsuleGeometry(0.14, 0.9, 6, 12)
      : new THREE.CylinderGeometry(0.14, 0.1, 1.1, 12);
    const fuse = new THREE.Mesh(fuseGeom, M(0xdee2e6));
    fuse.rotation.x = Math.PI / 2; g.add(fuse);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.32), M(0xdee2e6)); wing.position.y = 0.06; g.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.18), M(0xdee2e6)); tail.position.set(0, 0.1, -0.62); g.add(tail);
    const vfin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.2), M(0x1864ab)); vfin.position.set(0, 0.2, -0.62); g.add(vfin);
    for (const sx of [-0.95, 0.95]) {
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), M(0x343a40));
      nac.position.set(sx, 0.1, 0); g.add(nac);
      const p = bladeDisc(0.32, 0x343a40); p.position.set(sx, 0.28, 0); g.add(p); props.push(p);
    }
    g.userData.props = props; g.userData.rotorAxis = 'y';
    return g;
  },
};

function heli(bodyColor, accent, cross = false) {
  const g = new THREE.Group(); const props = [];
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), M(bodyColor));
  cabin.scale.set(1, 0.85, 1.35); g.add(cabin);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), M(0x9bc2e6, { transparent: true, opacity: 0.8, metalness: 0.1 }));
  canopy.position.set(0, 0.06, 0.2); g.add(canopy);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.9, 8), M(bodyColor));
  boom.rotation.x = Math.PI / 2; boom.position.set(0, 0.03, -0.62); g.add(boom);
  const vfin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.14), M(accent));
  vfin.position.set(0, 0.12, -1.05); g.add(vfin);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), M(DARK));
  mast.position.y = 0.28; g.add(mast);
  const main = bladeDisc(0.85, 0x22262b, 0.22); main.position.y = 0.38; g.add(main); props.push(main);
  const tailProp = bladeDisc(0.16, accent, 0.4);
  tailProp.rotation.z = Math.PI / 2; tailProp.position.set(0.06, 0.1, -1.02); g.add(tailProp); props.push(tailProp);
  for (const sx of [-0.18, 0.18]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), M(DARK));
    skid.rotation.x = Math.PI / 2; skid.position.set(sx, -0.28, 0.05); g.add(skid);
  }
  if (cross) {
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.005, 0.06), M(0xd0342c)); c1.position.set(0, 0.226, 0.2);
    const c2 = c1.clone(); c2.rotation.y = Math.PI / 2; g.add(c1, c2);
  }
  g.userData.props = props; g.userData.rotorAxis = 'y';
  return g;
}

function fixedwing({ wing, fuse, color, accent, pusher, sensor, hardpoints }) {
  const g = new THREE.Group(); const props = [];
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, fuse, 12), M(color));
  body.rotation.x = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), M(color));
  nose.position.z = fuse / 2; g.add(nose);
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(wing, 0.035, 0.34), M(color));
  mainWing.position.set(0, 0.05, 0.1); g.add(mainWing);
  for (const sx of [-wing / 2 + 0.1, wing / 2 - 0.1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.3), M(accent));
    tip.position.set(sx, 0.1, 0.1); g.add(tip);
  }
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.22), M(color));
  hTail.position.set(0, 0.04, -fuse / 2 + 0.05); g.add(hTail);
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.22), M(accent));
  vTail.position.set(0, 0.2, -fuse / 2 + 0.05); g.add(vTail);
  const prop = bladeDisc(0.3, 0x22262b, 0.3);
  prop.rotation.x = Math.PI / 2;
  prop.position.z = pusher ? -fuse / 2 - 0.06 : fuse / 2 + 0.12;
  g.add(prop); props.push(prop);
  if (sensor) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), M(0x22262b, { metalness: 0.7 }));
    ball.position.set(0, -0.12, fuse / 2 - 0.3); g.add(ball);
  }
  if (hardpoints) for (const sx of [-0.6, 0.6]) {
    const msl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), M(0x555b62));
    msl.rotation.x = Math.PI / 2; msl.position.set(sx, -0.05, 0.1); g.add(msl);
  }
  g.userData.props = props; g.userData.rotorAxis = 'x';
  return g;
}

/** Build a fleet model by id (falls back to colibri). */
export function buildDrone(id) {
  const b = BUILDERS[id] || BUILDERS.colibri;
  const model = b();
  model.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
  return model;
}
