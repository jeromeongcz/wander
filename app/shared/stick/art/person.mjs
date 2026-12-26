import {Eye,Wavy} from '../mood.mjs';
// Ported from wanderer engine/person.jsx; numbers and colours are unchanged.
import {jsx,Fragment,ArtworkTreatmentContext,useArtworkTreatment,Oval,Rect,Poly,Path,Capsule,Sky,Label} from './runtime.mjs';
import {Shape} from './models.mjs';
import {rigPose} from '../rig.mjs';
import {Animal} from './animal.mjs';
import * as Bold from './bold-art.mjs';
import * as Soft from './art.mjs';
/** The app draws the face itself, so a face circle in the design is dropped, even when its colour is a shade off the skin. */
const isFace=({type,color,points:p},skin)=>type==='ellipse'&&Math.abs(p[2])>=.7&&Math.abs(p[3])>=.7&&Math.hypot(p[0],p[1])<=.25||[1,3,5].every(i=>Math.abs(parseInt(color.slice(i,i+2),16)-parseInt(skin.slice(i,i+2),16))<=12);
const INK = "#1a1723";
function Outline({ shape: { type, points: p, width }, z }) {
  const edge = 0.05 * useArtworkTreatment().outline;
  if (type === "text") return null;
  if (type === "ellipse") return jsx(Oval, { x: p[0], y: p[1], rx: Math.abs(p[2]) + edge, ry: Math.abs(p[3]) + edge, c: INK, z });
  const q = type === "rect" ? [p[0], p[1], p[2], p[1], p[2], p[3], p[0], p[3]] : p, at = (i) => [q[i * 2], q[i * 2 + 1]], n = q.length / 2;
  return jsx(Fragment, null, Array.from({ length: type === "line" ? n - 1 : n }, (_, i) => jsx(Capsule, { key: i, a: at(i), b: at((i + 1) % n), width: (type === "line" ? width : 0) + 1.8 * edge, c: INK, z })));
}
export function Part({ shapes = [], z }) {
  return shapes.map((s, i) => jsx(Fragment, { key: i }, jsx(Outline, { shape: s, z: z + i * 7e-4 }), jsx(Shape, { shape: s, z: z + i * 7e-4 + 35e-5 })));
}
export function Bone({ a, b, part, z }) {
  return jsx(Fragment, null, jsx(Capsule, { a, b, width: part.width + 0.07, c: INK, z }), jsx(Capsule, { a, b, width: part.width, c: part.color, z: z + 8e-3 }));
}
export function Foot({ at, angle, face, c, z }) {
  return jsx("group", { position: [at[0], at[1] - 0.085, z], rotation: [0, 0, angle] }, jsx(Oval, { x: face * 0.1, rx: 0.26, ry: 0.13, c: INK }), jsx(Oval, { x: face * 0.1, y: 0.01, rx: 0.21, ry: 0.09, c, z: 6e-3 }));
}
export function Face({ design: { eyes, mouth, browColor, skin }, pose, z }) {
  const worry = pose.gesture.worried || 0;
  const { t, face, talk, blink, gesture } = pose, turn = Math.max(pose.stride, gesture.turn), emotion = gesture.smile - gesture.sad - gesture.fear * 0.5;
  const shift = face * (0.08 + 0.12 * turn), open = talk * (0.06 + 0.15 * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.4 + 0.7))),
  s = eyes.size, y = mouth.y, w = mouth.width, curve = 0.04 + emotion * 0.12;
  return jsx("group", { position: [shift, 0, z] }, [-1, 1].map((side) => jsx("group", { key: side, position: [side * eyes.x, eyes.y, 0] }, jsx(Capsule, { a: [-s, s * 1.55 + side * emotion * 0.06 + (side === 1 ? worry * s * 0.8 : 0)], b: [s, s * 1.55 - side * emotion * 0.06 + (side === -1 ? worry * s * 0.8 : 0)], width: 0.06, c: browColor }), jsx(Eye, { gesture, r: s * 1.1, skin: skin, ink: INK, children: blink > 0.7 ? jsx(Capsule, { a: [-s, 0], b: [s, 0], width: 0.06, c: INK, z: 2e-3 }) : jsx(Fragment, null, jsx(Oval, { rx: s, ry: s * 1.2 * (1 - 0.95 * blink), c: INK }), jsx(Oval, { rx: s * 0.75, ry: s * 0.95 * (1 - 0.95 * blink), c: "#fffdf8", z: 2e-3 }), jsx(Oval, { x: face * s * 0.2, rx: s * 0.45, ry: s * 0.6 * (1 - 0.95 * blink), c: INK, z: 4e-3 })) }))), talk > 0.065 ? jsx(Oval, { y, rx: w * 0.6, ry: open + 0.03, c: INK, z: 5e-3 }) : worry > 0.3 ? jsx(Wavy, { y, w, c: INK, z: 5e-3 }) : jsx(Fragment, null, jsx(Capsule, { a: [-w, y + curve], b: [0, y - curve], width: 0.05, c: INK, z: 5e-3 }), jsx(Capsule, { a: [0, y - curve], b: [w, y + curve], width: 0.05, c: INK, z: 5e-3 })));
}
export function GeneratedPerson({ poseState, design, z = 0.8 }) {
  if (design.type && design.type !== "human") return jsx(Animal, { pose: rigPose(poseState), design, z });
  const pose = rigPose(poseState), { x, face, scale, p1, p2, left, right, hipL, hipR, ankL, ankR, kneeL, kneeR, head, bodyS, torsoX, hipY, nod, actor } = pose;
  // A person is the style's own figure wearing the design: the same head, face and hands, on thin stick limbs in every style.
  const { Head, Limb, Hand } = useArtworkTreatment().id === "Soft Illustrated Stickman" ? Soft : Bold;
  const leg = (hip, knee, ankle, foot, at) => jsx(Fragment, null, jsx(Limb, { a: hip, b: knee, c: ankle, w: 0.09, fill: INK, z: at }), jsx(Foot, { at: ankle, angle: foot.rotation, face, c: design.footColor, z: at + 0.023 }));
  const arm = (a, at) => jsx(Fragment, null, jsx(Limb, { a: a.shoulder, b: a.elbow, c: a.hand, w: 0.1, fill: INK, z: at }), jsx(Hand, { x: a.hand[0], y: a.hand[1], z: at + 0.033, fill: design.skin }));
  const behind = actor.view === "back", near = poseState.call?.k || (poseState.reach?.head?.k ?? 0) > 0.25 ? 0.4 : 0;
  const headAt = (depth) => ({ position: [head[0], head[1], depth], rotation: [0, 0, nod + bodyS] });
  return jsx("group", { position: [x, 0, z], scale }, jsx(Oval, { y: 0.04, rx: 0.74, ry: 0.13, c: "#4b524f", opacity: 0.28, z: -0.015 }), leg(hipL, kneeL, ankL, p1, 0.02), arm(left, 0.05 + near), leg(hipR, kneeR, ankR, p2, 0.055), jsx("group", { ...headAt(0.092) }, jsx(Part, { shapes: design.hairBack, z: 0 })), jsx("group", { position: [torsoX, hipY, 0.14], rotation: [0, 0, bodyS] }, jsx(Part, { shapes: design.torso, z: 0 }), actor.prop === "bag" && jsx(Fragment, null, jsx(Capsule, { a: [-0.3, 0.82], b: [0.34, 0.05], width: 0.08, c: INK, z: 0.05 }), jsx(Rect, { x: 0.4, y: 0, w: 0.42, h: 0.38, c: "#b47d62", z: 0.052 }))), arm(right, 0.21 + near), behind ? jsx("group", { ...headAt(0.29) }, jsx(Oval, { rx: 1.14, ry: 0.95, c: INK }), jsx(Oval, { rx: 1.03, ry: 0.84, c: design.skin, z: 4e-3 }), jsx(Part, { shapes: design.hairBack, z: 0.05 }))
    : jsx(Head, { x: head[0], y: head[1], z: 0.29, t: pose.t, talking: pose.talk, face, nod: nod + bodyS, blink: pose.blink, turn: Math.max(pose.stride, pose.gesture.turn), gesture: pose.gesture, emotion: pose.gesture.smile - pose.gesture.sad - pose.gesture.fear * 0.5, fear: pose.gesture.fear, bare: {
      skin: design.skin,
      // The figure's own crown of hair, in the designed colour, so AI hair shapes never leave the head patchy.
      hair: (design.hairBack[0] ?? design.hairFront[0])?.color,
      // Hats and streaks, then the hair, then the face details. A face circle of its own is dropped: the figure has one.
      over: jsx(Fragment, null, jsx(Part, { shapes: design.hairFront, z: 0.024 }), jsx(Part, { shapes: design.head.filter((shape) => !isFace(shape, design.skin)), z: 0.033 }), (design.face ?? []).map((shape, i) => jsx(Shape, { key: i, shape, z: 0.036 })))
    } }));
}
export function PlainStage() {
  return jsx(Fragment, null, jsx(Sky, { c: "#b9d3df" }), jsx(Rect, { x: 0, y: 7, w: 60, h: 20, c: "#b9d3df", z: -2 }), jsx(Rect, { x: 0, y: -5, w: 60, h: 10.1, c: "#9a9184", z: -1 }));
}
