// Ported from wanderer engine/art-variant.jsx; numbers and colours are unchanged.
import {jsx,Fragment,ArtworkTreatmentContext,useArtworkTreatment,Oval,Rect,Poly,Path,Capsule,Sky,Label} from './runtime.mjs';
import {Tree,House} from './art.mjs';
import {artTreatment} from '../treatment.mjs';
import * as Bold from './bold-art.mjs';
function VillageFraming() {
  return jsx(Fragment, null, jsx(House, { x: -6.9, y: 0.46, w: 4.6, h: 3.2, z: -1.22, c: "#afbda4", roof: "#b47c68" }), jsx(House, { x: 6.95, y: 0.46, w: 4.3, h: 3.1, z: -1.23, c: "#b4baa5", roof: "#b47c68" }), jsx(Tree, { x: -5.3, y: 0.55, scale: 1.35, z: -0.64 }), jsx(Tree, { x: 5.65, y: 0.55, scale: 1.12, z: -0.66 }), jsx(Rect, { x: -5.7, y: 0.33, w: 3.1, h: 0.1, c: "#9b8b70", z: -0.28 }), [-6.6, -5.9, -5.2, 4.5, 5.2, 5.9, 6.6].map((x, i) => jsx("group", { key: x, position: [x, 0.56, -0.26] }, jsx(Capsule, { a: [0, 0], b: [-0.13, 0.28], width: 0.05, c: "#41694e" }), jsx(Capsule, { a: [0, 0], b: [0.15, 0.25], width: 0.05, c: "#41694e" }), jsx(Oval, { x: -0.12, y: 0.27, rx: 0.075, c: i % 2 ? "#bb805e" : "#d8ba65" }))));
}
const environments = { village: Bold.Village, room: Bold.Room, forest: Bold.Forest, school: Bold.School };
export function VariantEnvironment({ style, scene, look }) {
  const Environment = environments[scene.environment] || Bold.Village;
  return jsx(ArtworkTreatmentContext.Provider, { value: look ?? artTreatment(style, "environment") }, jsx(Environment, { effect: scene.effect }), scene.environment === "village" && jsx(VillageFraming, null), (style === "Graphic Novel Stickman" || style === "Monochrome Stickman") && jsx("group", { position: [0, 0, 0.2] }, jsx(Poly, { points: [[-12, -0.83], [-9, -0.83], [-4, -2.2], [-8, -2.2]], c: "#34494b" }), jsx(Poly, { points: [[2.7, -0.83], [5.1, -0.83], [11, -2.8], [7.3, -2.8]], c: "#34494b" }), scene.effect === "rain" && jsx(Oval, { x: -1.8, y: -1.35, rx: 0.63, ry: 0.05, c: "#a6b9ca", opacity: 0.42, z: 5e-3 })));
}
export function VariantPerson({ style, ...props }) {
  return jsx(ArtworkTreatmentContext.Provider, { value: artTreatment(style, "actor") }, jsx(Bold.StickPerson, { ...props }));
}
