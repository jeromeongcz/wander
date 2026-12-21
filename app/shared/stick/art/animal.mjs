// Ported from wanderer engine/animal.jsx; numbers and colours are unchanged.
import {jsx,Fragment,ArtworkTreatmentContext,useArtworkTreatment,Oval,Rect,Poly,Path,Capsule,Sky,Label} from './runtime.mjs';
import {Part,Bone,Face,Foot} from './person.mjs';
import {kneeFor,mix} from '../motion.mjs';
const INK = "#1a1723";
export function Animal({ pose, design, z }) {
  const { x, scale, t, stride, gait, face, talk, gesture, nod, sitting, actor } = pose, { limbs, type } = design, side = face < 0 ? -1 : 1;
  const wag = (0.1 + 0.45 * gesture.wave) * Math.sin(t * (gesture.wave ? 11 : 2.5)), peck = gesture.nod * 0.6 * Math.abs(Math.sin(t * 6)) + gesture.talk * 0;
  const shapes = { torso: design.torso, head: design.head, tail: design.hairBack, extra: design.hairFront };
  const head = (at, rotation = 0) => jsx("group", { position: [at[0], at[1], 0.3], rotation: [0, 0, rotation] }, jsx(Part, { shapes: shapes.head, z: 0 }), jsx(Face, { design, pose: { ...pose, face: 1, talk }, z: 0.05 }));
  let body;
  if (type === "fish") {
    const sway = Math.sin(t * (stride ? 11 : 3)) * (0.15 + 0.25 * stride), y = 1.6 + 0.08 * Math.sin(t * 2);
    body = jsx(Fragment, null, jsx("group", { position: [-0.9, y, 0], rotation: [0, 0, sway] }, jsx(Part, { shapes: shapes.tail, z: 0 })), jsx("group", { position: [0, y, 0.1], rotation: [0, 0, sway * 0.15] }, jsx(Part, { shapes: shapes.torso, z: 0 }), jsx(Part, { shapes: shapes.extra, z: 0.05 })), head([0.8, y]));
  } else if (type === "legless") {
    const length = 2.6, parts = Array.from({ length: 13 }, (_, i) => {
      const u = i / 12, wave = Math.sin(u * 9 - t * (stride ? 10 : 2)) * (0.12 + 0.2 * stride) * (1 - u * 0.4);
      return [-length / 2 + u * length, 0.3 + wave * (1 - gesture.wave) + gesture.wave * u * u * 0.9];
    });
    body = jsx(Fragment, null, parts.slice(1).map((b, i) => jsx(Bone, { key: i, a: parts[i], b, part: { color: limbs.thigh.color, width: limbs.thigh.width * (1 + i / 8) }, z: i * 4e-3 })), jsx("group", { position: [0, 0, 0.1] }, jsx(Part, { shapes: shapes.torso, z: 0 })), head(parts.at(-1), nod));
  } else {
    const bird = type === "bird", stand = bird ? 0.75 : 1.05, hipY = stand - sitting * 0.45 - pose.lying * (stand - 0.3) + 0.04 * Math.abs(Math.sin(gait)) * stride, bodyY = hipY + (bird ? 0.35 : 0.3);
    const legs = (bird ? [[-0.18, 0, 0.02], [0.18, Math.PI, 0.03]] : [[-0.75, 0, 0.02], [0.55, Math.PI, 0.025], [-0.55, Math.PI, 0.2], [0.75, 0, 0.205]]).map(([hx, offset, at], i) => {
      const step = stride * Math.sin(gait + offset), foot = [hx + step * 0.32, 0.14 + Math.max(0, Math.cos(gait + offset)) * 0.22 * stride], air = Math.min(1, pose.altitude * 3), tucked = [mix(foot[0], hx - 0.2, air), mix(foot[1], hipY - 0.2, air)], hip = [hx, hipY], knee = kneeFor(hip, tucked, hipY * 0.55, hipY * 0.55, bird ? -1 : hx < 0 ? -1 : 1);
      return jsx(Fragment, { key: i }, jsx(Bone, { a: hip, b: knee, part: limbs.thigh, z: at }), jsx(Bone, { a: knee, b: tucked, part: limbs.shin, z: at + 0.01 }), jsx(Foot, { at: tucked, angle: 0, face: 1, c: design.footColor, z: at + 0.02 }));
    });
    body = jsx(Fragment, null, legs, jsx("group", { position: [bird ? -0.55 : -1, bodyY, 0.08], rotation: [0, 0, wag] }, jsx(Part, { shapes: shapes.tail, z: 0 })), jsx("group", { position: [0, bodyY, 0.12] }, jsx(Part, { shapes: shapes.torso, z: 0 })), bird ? jsx("group", { position: [-0.05, bodyY + 0.05, 0.22], rotation: [0, 0, gesture.wave * 0.9 * Math.sin(t * 14) + pose.flap * 0.9] }, jsx(Part, { shapes: shapes.extra, z: 0 })) : null, head([(bird ? 0.45 : 1.05) + peck * 0.25, bodyY + (bird ? 0.65 : 0.7) - peck], -peck + nod), !bird && jsx("group", { position: [1.05 + peck * 0.25, bodyY + 0.7 - peck, 0.37], rotation: [0, 0, -peck + nod] }, jsx(Part, { shapes: shapes.extra, z: 0 })));
  }
  // Only birds and four-legged animals leave the ground; the shadow stays behind and shrinks.
  const up = type === "bird" || type === "quadruped" ? pose.altitude / scale : 0, shade = 1 / (1 + up * 0.3);
  return jsx("group", { position: [x, 0, z], scale }, jsx(Oval, { y: 0.04, rx: (type === "bird" ? 0.55 : 1.2) * shade, ry: 0.12 * shade, c: "#4b524f", opacity: 0.28, z: -0.015 }), jsx("group", { position: [0, up, 0], scale: [side, 1, 1] }, body));
}
