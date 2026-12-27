// Ported from wanderer engine/models.jsx; numbers and colours are unchanged.
import {jsx,Fragment,ArtworkTreatmentContext,useArtworkTreatment,Oval,Rect,Poly,Path,Capsule,Sky,Label,Words} from './runtime.mjs';
import {defaultTreatment} from '../treatment.mjs';
import {rigPose,liftOf,worldPoint} from '../rig.mjs';
import {mix} from '../motion.mjs';
import {boxOf} from '../dressing.mjs';
import {finished,halo,ownThing} from './cinematic-places.mjs';
const pairs = (points) => Array.from({ length: points.length / 2 }, (_, i) => [points[i * 2], points[i * 2 + 1]]);
export function Shape({ shape, z }) {
  const { type, color: c, points: p, width, text } = shape, fine = useArtworkTreatment().fine && finished(shape);
  // A picture of somebody, such as on a video call; without anybody it is the usual grey figure.
  if (shape.person) {
    const [x1, y1, x2, y2] = p, u = (y2 - y1) < 0 ? y1 - y2 : y2 - y1, x = (x1 + x2) / 2, low = Math.min(y1, y2);
    if (shape.shown) return jsx("node", { node: { kind: "window", z, box: [Math.min(x1, x2), low, Math.max(x1, x2), low + u], ...shape.shown } });
    return jsx(Fragment, null, jsx(Oval, { x, y: low + u * 0.58, rx: u * 0.17, ry: u * 0.19, c, z }), jsx(Poly, { points: [[-0.33, 0], [-0.31, 0.16], [-0.2, 0.29], [0, 0.34], [0.2, 0.29], [0.31, 0.16], [0.33, 0]].map(([a, b]) => [x + a * u, low + b * u]), c, z }));
  }
  if (fine) return jsx("node", { node: { kind: "art", z, items: fine } });
  if (type === "text") return jsx(Words, { x: (p[0] + p[2]) / 2, y: (p[1] + p[3]) / 2, w: Math.abs(p[2] - p[0]), h: Math.abs(p[3] - p[1]), text, c, z });
  if (type === "rect") return jsx(Rect, { x: (p[0] + p[2]) / 2, y: (p[1] + p[3]) / 2, w: Math.abs(p[2] - p[0]), h: Math.abs(p[3] - p[1]), c, z });
  if (type === "ellipse") return jsx(Oval, { x: p[0], y: p[1], rx: Math.abs(p[2]), ry: Math.abs(p[3]), c, z });
  if (type === "polygon") return jsx(Poly, { points: pairs(p), c, z });
  return jsx(Fragment, null, pairs(p).slice(1).map((b, i) => jsx(Capsule, { key: i, a: pairs(p)[i], b, width, c, z })));
}
// The ink edge that makes a designed place or object match the figures. Lines, letters and glows are details and get none,
// and a small shape gets a thinner one, so fine print stays readable.
export function Edge({ shape, z }) {
  const { type, points: p } = shape, art = useArtworkTreatment();
  if (type === "line" || type === "text" || shape.plain || shape.person || art.fine) return null;
  const [x1, y1, x2, y2] = boxOf(shape), least = Math.min(x2 - x1, y2 - y1), width = 0.08 * Math.min(1, least / 0.35);
  if (least < 0.1) return null;
  if (type === "ellipse") return jsx(Oval, { x: p[0], y: p[1], rx: Math.abs(p[2]) + width / 2, ry: Math.abs(p[3]) + width / 2, c: "#1a1723", z });
  const corners = type === "rect" ? [[p[0], p[1]], [p[2], p[1]], [p[2], p[3]], [p[0], p[3]]] : pairs(p);
  return jsx(Fragment, null, corners.map((a, i) => jsx(Capsule, { key: i, a, b: corners[(i + 1) % corners.length], width, c: "#1a1723", z })));
}
function Glow({ shape: { type, color, points: p }, z, strength = 1 }) {
  const corners = type === "ellipse" ? [[p[0] - p[2], p[1] - p[3]], [p[0] + p[2], p[1] + p[3]]] : pairs(p), xs = corners.map((a) => a[0]), ys = corners.map((a) => a[1]);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2, r = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
  return jsx(Fragment, null, [3.2, 2.3, 1.6].map((k) => jsx(Oval, { key: k, x, y, rx: r * k, c: color, opacity: 0.11 * strength, z })));
}
export function propCopies(prop, n, t, duration, poses = []) {
  const progress = duration > 0 ? Math.min(1, Math.max(0, t / duration)) : 0, held = prop.holder && poses.find((p) => p.actor.id === prop.holder);
  if (held) {
    const { right, left, head, scale, bodyS } = rigPose(held), lift = liftOf(held), r = held.headSize ?? 1;
    // A name tag is worn on the chest, whoever is said to hold it.
    if (prop.worn) return [{ x: held.x + ((left.shoulder[0] + right.shoulder[0]) / 2 + 0.24) * scale, y: ((left.shoulder[1] + right.shoulder[1]) / 2 - 0.4) * scale + lift - (prop.sink ?? 0), z: 1.19, rotation: bodyS, glow: 1 }];
    // What is handed over goes from one reaching hand to the other, and only then to where it is carried.
    const grip = (pose) => {
      const rig = rigPose(pose), near = pose.reach?.passes && (pose.reach.x < 0 ? rig.left : rig.right).hand;
      const carry = prop.two ? rig.right.hand.map((v, i) => (v + rig.left.hand[i]) / 2) : (prop.other ? rig.left : rig.right).hand;
      const [x, y] = worldPoint(pose, near ? carry.map((v, i) => mix(v, near[i], pose.reach.weight)) : carry), top = prop.box?.[3];
      // Something large is held lower, so it never hides the face of whoever holds it.
      return [x, top === undefined ? y : y - (1 - (pose.reach?.head?.k ?? 0)) * Math.max(0, Math.min((top - prop.box[1]) * 0.45, y - (prop.sink ?? 0) + top - worldPoint(pose, [0, rig.head[1] - (pose.headSize ?? 1)])[1]))];
    };
    const giver = prop.passing && poses.find((p) => p.actor.id === prop.passing.with), there = giver && grip(giver);
    const [x, y] = grip(held).map((v, i) => there ? mix(v, there[i], prop.passing.k) : v), box = prop.box;
    // On its way between the hand and the place where it lies.
    const { rest } = prop, settled = (a) => rest?.k ? { ...a, x: mix(a.x, rest.x, rest.k), y: mix(a.y, rest.y, rest.k), rotation: a.rotation * (1 - rest.k), flat: mix(1, rest.flat ?? 1, rest.k) } : a;
    const at = { x, y: y - (prop.sink ?? 0), z: held.counter ? 1.8 : 1.2, rotation: held.tilt ?? 0, glow: 1 };
    if (!box) return [settled(at)];
    const k = prop.wearing?.k ?? 0;
    if (!k) return [settled(at)];
    // Put on: a hat sits on the head, glasses over the eyes, anything else on the body.
    const { part } = prop.wearing, wide = { head: 2.25 * r, face: 1.5 * r, body: 1.35 }[part] * scale, fit = wide / Math.max(0.1, box[2] - box[0]);
    const [cx, cy] = worldPoint(held, part === "body" ? [(left.shoulder[0] + right.shoulder[0]) / 2, (left.shoulder[1] + right.shoulder[1]) / 2 - 0.45] : [head[0], head[1] + (part === "head" ? 0.3 : 0.05) * r]);
    return [settled({ ...at, x: mix(at.x, cx - (box[0] + box[2]) / 2 * fit, k), y: mix(at.y, cy - (part === "head" ? box[1] : (box[1] + box[3]) / 2) * fit, k), rotation: bodyS * k, fit: mix(1, fit, k) })];
  }
  const count = prop.repeat ?? 1, shown = prop.motion === "appear" ? Math.ceil(progress * count) : count;
  return Array.from({ length: shown }, (_, i) => {
    const phase = t * 2 + n + i * 0.7, end = prop.toX ?? prop.x;
    return {
      x: count > 1 ? prop.x + (end - prop.x) * i / (count - 1) : prop.motion === "move" ? prop.x + (end - prop.x) * progress : prop.x,
      y: prop.y + (prop.motion === "bob" ? 0.12 * Math.sin(phase) : 0),
      z: (prop.place ? -0.15 : prop.front ? 1.6 : 0) + n * 0.05 + i * 1e-4,
      rotation: prop.motion === "sway" ? 0.07 * Math.sin(phase * 0.8) : 0,
      glow: prop.motion === "flicker" ? 1 + 0.45 * Math.sin(t * 17 + i) * Math.sin(t * 7.3 + n) : 1
    };
  });
}
export function Props({ models = [], props = [], t = 0, duration = 1, poses = [] }) {
  const fine = useArtworkTreatment().fine;
  return props.map((p, n) => {
    const model = models.find((m) => m.id === p.model);
    if (!model) return null;
    const own = fine && ownThing(model);
    return propCopies(p, n, t, duration, poses).map((at, copy) => jsx("group", { key: n + "-" + copy, position: [at.x, at.y, at.z], rotation: [0, 0, at.rotation], scale: [p.scale * (at.fit ?? 1), p.scale * (at.flat ?? p.flat ?? 1) * (at.fit ?? 1), 1] }, own ? jsx("node", { node: { kind: "art", z: 0, items: own } }) : model.shapes.map((s, i) => {
      const z = i * 7e-4;
      const element = s.glow && fine ? jsx(Fragment, { key: i }, jsx("node", { node: { kind: "art", z, items: halo(s, at.glow) } }), jsx(ArtworkTreatmentContext.Provider, { value: defaultTreatment }, jsx(Shape, { shape: s, z: z + 3e-4 }))) : s.glow ? jsx(ArtworkTreatmentContext.Provider, { key: i, value: defaultTreatment }, jsx(Glow, { shape: s, z, strength: at.glow }), jsx(Shape, { shape: s, z: z + 3e-4 })) : jsx(Fragment, { key: i }, jsx(Edge, { shape: s, z }), jsx(Shape, { shape: s, z: z + 35e-5 }));
      return s.ambient || s.depth ? jsx("group", { key: i, ambient: s.ambient, depth: s.depth }, element) : element;
    })));
  });
}
