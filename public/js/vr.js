/**
 * VANTAGE UAV · VR control display (experimental)
 * ───────────────────────────────────────────────
 * Side-by-side stereo presentation of the FPV feed for phone-in-headset
 * (Cardboard-class) viewers. The Three.js overlay renders once per eye
 * with a small interpupillary offset; the basemap stays monoscopic
 * behind a centre divider. Toggle: Settings → Display → VR split view.
 * When WebXR immersive-vr is available we surface a hint — full WebXR
 * map rendering is out of scope for the basemap engine (documented in
 * docs/ARCHITECTURE.md).
 */
/* global THREE */
import { S } from './state.js';

export const VR = { active: false, ipd: 0.032 };

export function vrAvailable() {
  return !!navigator.xr;
}

export function setVR(on) {
  VR.active = !!on;
  document.body.classList.toggle('vr-mode', VR.active);
}

/**
 * Render the overlay scene in stereo onto the shared renderer.
 * Called by main.js instead of a plain renderer.render() when VR.active.
 */
export function renderStereo(renderer, scene, camera) {
  const w = renderer.domElement.width, h = renderer.domElement.height;
  renderer.setScissorTest(true);

  for (const eye of [-1, 1]) {
    const cam = camera.clone();
    cam.aspect = (w / 2) / h;
    cam.position.x += eye * VR.ipd;
    cam.updateProjectionMatrix();
    const x = eye < 0 ? 0 : Math.floor(w / 2);
    renderer.setViewport(x, 0, Math.floor(w / 2), h);
    renderer.setScissor(x, 0, Math.floor(w / 2), h);
    renderer.render(scene, cam);
  }

  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, w, h);
}
