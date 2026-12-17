import * as T from 'three';
import {setAssetBase} from '@project/assets.ts';
setAssetBase('./');
import {
  firstKilometre,
  surfaceMaterials,
} from '@project/track/FirstKilometre.ts';
import { signalBuilder } from '@project/track/Signals.ts';
// Optional adapter for pre-existing railway infrastructure. Buildings stay in the GLB.
export function railway(scene, frame, start, end) {
  const detail = new T.Group(),
    batches = new Map(),
    signals = signalBuilder(detail);
  let f,
    active = false,
    block = [];
  const sections = [];
  function set(d) {
    f = frame(d);
    active = d >= start && d <= end;
    block = [];
    if (active) sections.push(block);
  }
  function box(color, x, y, z, w, h, l, kind = 'box') {
    if (!active) return;
    const axis = f.forward.clone().setY(0).normalize(),
      p = f.at(x, y).addScaledVector(axis, z);
    block.push({ color, p, w, h, l, kind, axis, y });
  }
  function bar(color, a, b, w) {
    if (!active) return;
    const pos = ([x, y, z]) => f.at(x, y).addScaledVector(f.forward, z);
    const p = pos(a),
      q = pos(b),
      axis = q.clone().sub(p);
    block.push({
      color,
      p: p.lerp(q, 0.5),
      w,
      h: w,
      l: axis.length(),
      kind: 'alloy',
      axis,
    });
  }
  function signal(...args) {
    if (active) signals(f, ...args);
  }
  firstKilometre({ scene: detail, frame, set, box, bar, signal });
  for (const group of sections) {
    // Already represented in the reconstruction: spanning gantries and bridge.
    if (group.some((b) => b.w > 9 && b.y > 5)) continue;
    for (const b of group) {
      if (!batches.has(b.kind)) batches.set(b.kind, []);
      batches.get(b.kind).push(b);
    }
  }
  const mats = surfaceMaterials();
  for (const [kind, items] of batches) {
    const m = new T.InstancedMesh(
      kind === 'post'
        ? new T.CylinderGeometry(0.5, 0.5, 1, 12)
        : new T.BoxGeometry(),
      mats[kind] ||
        new T.MeshStandardMaterial({ metalness: 0.28, roughness: 0.58 }),
      items.length,
    );
    items.forEach(({ p, axis, w, h, l, color }, i) => {
      const t = new T.Matrix4().lookAt(
        axis,
        new T.Vector3(),
        new T.Vector3(0, 1, 0),
      );
      m.setMatrixAt(i, t.scale(new T.Vector3(w, h, l)).setPosition(p));
      m.setColorAt(i, new T.Color(color));
    });
    m.receiveShadow = m.castShadow = true;
    detail.add(m);
  }
  scene.add(detail);
  return detail;
}
