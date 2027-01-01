/**
 * Draws the plant a garden note grows into, as SVG markup, at build time. A note picks its plant
 * with the `plant` field (or gets one from its name), and its status says how far it has grown.
 *
 * Every plant stands on (0, 0) and grows towards negative y: seeds reach about 50 units, growing
 * plants 110 and evergreen ones 180. Colours are the `f-…` (fill) and `s-…` (stroke) classes in
 * styles/plants.css, so day and night share one drawing.
 */

export const PLANTS = [
  "apple",
  "barley",
  "bean",
  "bulrush",
  "dandelion",
  "fern",
  "mushroom",
  "oak",
  "sunflower",
] as const;

export type PlantName = (typeof PLANTS)[number];
export type PlantStage = "seed" | "growing" | "evergreen" | "experimental";

type Point = [x: number, y: number];
type Tones = [dark: string, light: string];
type Draw = (stage: Exclude<PlantStage, "experimental">, random: () => number) => string;

/* --- Numbers --- */

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const n = (value: number) => String(Math.round(value * 10) / 10);
const p = (x: number, y: number) => `${n(x)} ${n(y)}`;

function hash(text: string) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Repeatable random numbers, so a plant keeps its shape from one build to the next */
function seeded(text: string) {
  let h = hash(text);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turns "along, across" of an axis leaving (x, y) at `angle` from vertical into a point */
function axis(x: number, y: number, angle: number) {
  const s = Math.sin(rad(angle));
  const c = Math.cos(rad(angle));
  return (along: number, across = 0): Point => [x + along * s + across * c, y - along * c + across * s];
}

/* --- Marks --- */

const fill = (colour: string, d: string) => `<path class="f-${colour}" d="${d}"/>`;
const line = (colour: string, d: string, width: number, dash?: string) =>
  `<path class="s-${colour}" d="${d}" stroke-width="${n(width)}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
const disc = (colour: string, x: number, y: number, r: number) =>
  `<circle class="f-${colour}" cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;
/** A ring of dots or spokes: a dashed circle costs a fraction of drawing each one */
const ring = (colour: string, x: number, y: number, r: number, width: number, dash: string) =>
  `<circle class="s-${colour}" cx="${n(x)}" cy="${n(y)}" r="${n(r)}" stroke-width="${n(width)}" stroke-dasharray="${dash}"/>`;

const GREEN: Tones = ["leaf-dark", "leaf"];
const BRIGHT: Tones = ["leaf", "leaf-lit"];

interface Stem {
  d: string;
  at: (t: number) => Point;
  heading: (t: number) => number;
}

function cubic(a: Point, b: Point, c: Point, d: Point): Stem {
  return {
    d: `M${p(...a)}C${p(...b)} ${p(...c)} ${p(...d)}`,
    at(t) {
      const m = 1 - t;
      const f = (i: 0 | 1) => m ** 3 * a[i] + 3 * m * m * t * b[i] + 3 * m * t * t * c[i] + t ** 3 * d[i];
      return [f(0), f(1)];
    },
    heading(t) {
      const m = 1 - t;
      const f = (i: 0 | 1) => 3 * m * m * (b[i] - a[i]) + 6 * m * t * (c[i] - b[i]) + 3 * t * t * (d[i] - c[i]);
      return (Math.atan2(f(0), -f(1)) * 180) / Math.PI;
    },
  };
}

/** A stem between two points, bowing sideways */
function stem([x0, y0]: Point, [x1, y1]: Point, bow = 0) {
  const rise = y1 - y0;
  return cubic([x0, y0], [x0 + bow, y0 + rise * 0.35], [x1 + bow * 0.6, y0 + rise * 0.7], [x1, y1]);
}

/* --- Leaves --- */

/** Outline of a pointed leaf, for the ones too small or too many to shade */
function leafPath([x, y]: Point, angle: number, length: number, width: number, curl = 0) {
  const at = axis(x, y, angle);
  const side = (s: 1 | -1) => [at(length * 0.18, s * width), at(length * 0.62, s * width + curl * 0.4)];
  const [a, b] = side(-1);
  const [c, e] = side(1);
  return `M${p(x, y)}C${p(...a)} ${p(...b)} ${p(...at(length, curl))}C${p(...e)} ${p(...c)} ${p(x, y)}Z`;
}

/** Pointed leaf in two tones, split along the midrib */
function leaf([x, y]: Point, angle: number, length: number, width: number, curl = 0, [dark, light] = GREEN) {
  const at = axis(x, y, angle);
  const half = `M${p(x, y)}C${p(...at(length * 0.18, width))} ${p(...at(length * 0.62, width + curl * 0.4))} ${p(...at(length, curl))}Q${p(...at(length * 0.5, curl * 0.15))} ${p(x, y)}Z`;
  return fill(dark, leafPath([x, y], angle, length, width, curl)) + fill(light, half);
}

/** Heart-shaped leaf on a stalk */
function heart([x, y]: Point, angle: number, length: number, { stalk = 4, curl = 0 } = {}) {
  const from = axis(x, y, angle);
  const at = (along: number, across: number) => p(...from(along + stalk, across));
  const w = length * 0.45;
  const tip = at(length, curl);
  const side = (s: 1 | -1) =>
    `M${at(0, 0)}C${at(-length * 0.22, s * w * 0.7)} ${at(length * 0.1, s * w * 1.55)} ${at(length * 0.45, s * w * 0.95)}Q${at(length * 0.75, s * w * 0.5 + curl * 0.6)} ${tip}Z`;
  return line("stem", `M${p(x, y)}L${at(0, 0)}`, 1.6) + fill("leaf-dark", side(-1)) + fill("leaf", side(1));
}

/** Oak leaf: round lobes down each side */
function oakLeaf([x, y]: Point, angle: number, length: number, [dark, light] = GREEN) {
  const from = axis(x, y, angle);
  const at = (along: number, across: number) => p(...from(along * length, across * length));
  /* Every lobe swells out to its first pair and folds back in at its second */
  const lobes = [[0.02, 0.24, 0.3, 0.1], [0.28, 0.44, 0.58, 0.13], [0.6, 0.42, 0.82, 0.12], [0.94, 0.22, 1, 0]];
  const half = (s: 1 | -1) => `M${p(x, y)}${lobes.map(([a, b, c, e]) => `Q${at(a, s * b)} ${at(c, s * e)}`).join("")}Z`;
  return fill(dark, half(-1)) + fill(light, half(1));
}

/** Dandelion leaf: teeth pointing back towards the root */
function toothed(angle: number, length: number, width: number) {
  const from = axis(0, 0, angle);
  const curl = angle > 0 ? 7 : -7;
  const at = (along: number, across: number) => p(...from(along * length, across * width + curl * along * along));
  const teeth = [[0.26, 0.34], [0.2, 0.75], [0.48, 0.42], [0.42, 1], [0.7, 0.5], [0.66, 1.05]];
  const half = (s: 1 | -1) =>
    `M0 0L${teeth.map(([along, across]) => at(along, s * across)).join("L")}Q${at(0.9, s * 0.8)} ${at(1, 0)}Q${at(0.5, 0)} 0 0Z`;
  return fill("leaf-dark", half(-1)) + fill("leaf", half(1));
}

/** Grass blade: widest at the ground, bending over at the tip */
function blade(x: number, angle: number, length: number, colour: string, width = 5, bend = angle / 5) {
  const at = axis(x, 0, angle);
  const w = width / 2;
  return fill(colour, `M${p(...at(0, -w))}Q${p(...at(length * 0.55, -w))} ${p(...at(length, bend))}Q${p(...at(length * 0.55, w))} ${p(...at(0, w))}Z`);
}

/** One arching fern frond, its leaflets drawn as strokes that shorten towards the tip */
function frond(angle: number, length: number, width: number, back: boolean) {
  const a = axis(0, 0, angle * 0.62)(length * 0.42);
  const b = axis(...a, angle * 0.95)(length * 0.34);
  const tip = axis(...b, angle * 1.25 + (Math.sign(angle) || 1) * 22)(length * 0.34);
  const rib = cubic([0, 0], a, b, tip);
  const rows = 16;
  const parts = ["", "", ""];
  for (let i = 0; i < rows; i++) {
    const t = 0.16 + (0.84 * i) / rows;
    const reach = width * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) * (t < 0.3 ? 0.6 + t * 1.3 : 1);
    for (const side of [-1, 1]) {
      const end = axis(0, 0, rib.heading(t) + side * (66 - t * 18))(Math.max(2, reach));
      parts[Math.min(2, Math.floor(t * 3))] += `M${p(...rib.at(t))}l${p(...end)}`;
    }
  }
  const colour = back ? "leaf-dark" : "leaf";
  return (
    line(colour, rib.d, 1.8) +
    line(colour, parts[0], 4.4) +
    line(colour, parts[1], 3.8) +
    line(colour, parts[2], 2.8) +
    (back ? "" : line("leaf-lit", rib.d, 0.9))
  );
}

/** A young fern frond, still coiled */
function fiddlehead(x: number, height: number, radius: number, lean: number) {
  const cx = x + lean;
  const cy = radius - height;
  const side = lean > 0 ? 1 : -1;
  const coil: Point[] = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const r = radius * (1 - 0.86 * t);
    const turn = Math.PI * (1 + 3.4 * t);
    return [cx + side * Math.cos(turn) * r, cy + Math.sin(turn) * r];
  });
  const [start, ...rest] = coil;
  const d = `M${n(x)} 0C${p(x, -height * 0.4)} ${p(start[0], cy + height * 0.32)} ${p(...start)}${rest.map((point) => `L${p(...point)}`).join("")}`;
  return line("leaf", d, radius * 0.62) + line("leaf-lit", d, radius * 0.2);
}

/* --- Flowers, fruit and the rest --- */

function sunflowerHead([x, y]: Point, radius: number, petals: number, turn: number) {
  const step = 360 / petals;
  const row = (offset: number, length: number, width: number) =>
    Array.from({ length: petals }, (_, i) => leafPath([x, y], turn + (i + offset) * step, length, width)).join("");
  const r = radius * 0.44;
  return (
    fill("gold-dark", row(0.5, radius * 0.96, radius * 0.17)) +
    fill("gold", row(0, radius, radius * 0.17)) +
    fill("gold-lit", row(0.08, radius * 0.86, radius * 0.07)) +
    disc("seed", x, y, r) +
    ring("nut", x, y, r * 0.68, r * 0.2, `0 ${n(r * 0.36)}`) +
    ring("nut", x, y, r * 0.32, r * 0.18, `0 ${n(r * 0.34)}`)
  );
}

function toadstool(x: number, height: number, width: number, tilt: number, colour: "beet" | "gold" = "beet") {
  const cap = width * 0.57;
  const top = cap * 0.62 - height;
  const cx = x + tilt * 0.5;
  const w = width * 0.12;
  const a = width / 2;
  const foot = (s: 1 | -1) => `${p(x + s * w * 1.5, -height * 0.16)} ${p(cx + s * w * 0.8, top * 0.6)} ${p(cx + s * w * 0.8, top)}`;
  const spots: [number, number, number][] =
    colour === "beet" ? [[-0.52, -0.3, 0.07], [-0.2, -0.62, 0.09], [0.18, -0.34, 0.08], [0.5, -0.42, 0.05], [0.26, -0.76, 0.05]] : [];
  return (
    fill("stalk", `M${n(x - w * 1.6)} 0C${foot(-1)}H${n(cx + w * 0.8)}L${n(x + w * 1.6)} 0Z`) +
    fill("stalk-dark", `M${n(x + w * 0.5)} 0L${p(cx + w * 0.1, top)}H${n(cx + w * 0.8)}C${p(cx + w * 0.8, top * 0.6)} ${p(x + w * 1.5, -height * 0.16)} ${n(x + w * 1.6)} 0Z`) +
    `<g transform="translate(${p(cx, top)}) rotate(${n(tilt)})">` +
    fill("stalk-dark", `M${n(-a * 0.98)} 0Q0 ${n(cap * 0.34)} ${n(a * 0.98)} 0Z`) +
    fill(`${colour}-dark`, `M${n(-a)} 0C${p(-a, -cap * 0.86)} ${p(-a * 0.42, -cap)} ${p(0, -cap)}S${p(a, -cap * 0.86)} ${n(a)} 0Q0 ${n(cap * 0.1)} ${n(-a)} 0Z`) +
    fill(colour, `M${n(-a)} 0C${p(-a, -cap * 0.86)} ${p(-a * 0.42, -cap)} ${p(0, -cap)}C${p(a * 0.5, -cap)} ${p(a * 0.72, -cap * 0.62)} ${p(a * 0.6, -cap * 0.02)}Q0 ${n(cap * 0.06)} ${n(-a)} 0Z`) +
    spots.map(([u, v, r]) => `<ellipse class="f-pale" cx="${n(u * a)}" cy="${n(v * cap)}" rx="${n(r * width)}" ry="${n(r * width * 0.8)}"/>`).join("") +
    "</g>"
  );
}

/** Dandelion in flower */
function daisy(x: number, y: number, r: number) {
  return (
    fill("leaf-dark", `M${p(x - r * 0.5, y + r * 0.2)}Q${p(x, y + r * 1.1)} ${p(x + r * 0.5, y + r * 0.2)}Z`) +
    ring("gold-dark flat", x, y, r * 0.62, r * 0.76, `${n(r * 0.2)} ${n(r * 0.05)}`) +
    ring("gold flat", x, y, r * 0.44, r * 0.64, `${n(r * 0.15)} ${n(r * 0.04)}`) +
    disc("gold-lit", x, y, r * 0.24)
  );
}

/** Dandelion gone to seed */
function clock(x: number, y: number, r: number) {
  return (
    disc("fluff", x, y, r) +
    ring("fluff-dark flat", x, y, r * 0.55, r * 0.72, `.7 ${n(r * 0.2)}`) +
    ring("fluff", x, y, r * 0.94, r * 0.13, `0 ${n(r * 0.225)}`) +
    ring("fluff", x, y, r * 0.68, r * 0.1, `0 ${n(r * 0.24)}`) +
    disc("wood", x, y, r * 0.17)
  );
}

/** A dandelion seed, away on the wind */
function parachute(x: number, y: number, angle: number) {
  const from = axis(x, y, angle);
  const at = (along: number, across = 0) => p(...from(along, across));
  return line("fluff-dark", `M${at(-7)}L${at(4)}L${at(9, -4.6)}M${at(4)}L${at(10.4)}M${at(4)}L${at(9, 4.6)}`, 0.8) + line("nut", `M${at(-9)}L${at(-6)}`, 1.7);
}

function bud(x: number, y: number, r: number) {
  const base: Point = [x, y + r * 0.8];
  return `<ellipse class="f-gold" cx="${n(x)}" cy="${n(y - r * 0.7)}" rx="${n(r * 0.6)}" ry="${n(r * 0.8)}"/>` + leaf(base, -16, r * 2, r * 0.6) + leaf(base, 16, r * 2, r * 0.6);
}

function acorn(x: number, y: number, angle: number, size = 1) {
  const from = axis(x, y, angle);
  const at = (along: number, across: number) => p(...from(along * size, across * size));
  return (
    fill("nut", `M${at(1, -5.4)}C${at(8, -6)} ${at(13, -3)} ${at(16, 0)}C${at(13, 3)} ${at(8, 6)} ${at(1, 5.4)}Z`) +
    fill("nut-lit", `M${at(1, -5.4)}C${at(8, -6)} ${at(13, -3)} ${at(16, 0)}Q${at(8, -1)} ${at(1, -0.6)}Z`) +
    fill("wood", `M${at(2.4, -6.6)}Q${at(-5, -5.6)} ${at(-5, 0)}Q${at(-5, 5.6)} ${at(2.4, 6.6)}Q${at(4, 0)} ${at(2.4, -6.6)}Z`) +
    line("wood", `M${at(-4, 0)}L${at(-8, 1)}`, 1.6 * size)
  );
}

function fruit(x: number, y: number, r: number) {
  return (
    line("wood", `M${p(x, y - r * 0.7)}q${p(r * 0.1, -r * 0.6)} ${p(r * 0.5, -r * 0.8)}`, 1.2) +
    disc("beet-dark", x, y, r) +
    disc("beet", x - r * 0.14, y - r * 0.12, r * 0.84) +
    disc("pink", x - r * 0.4, y - r * 0.36, r * 0.2)
  );
}

/** An apple core: where every apple tree starts */
function core(x: number, y: number) {
  const at = (dx: number, dy: number) => p(x + dx, y + dy);
  return (
    fill("beet", `M${at(-7, -6)}Q${at(0, -3)} ${at(7, -6)}Q${at(6, -9)} ${at(0, -8)}Q${at(-6, -9)} ${at(-7, -6)}ZM${at(-6.4, 4)}Q${at(0, 2)} ${at(6.4, 4)}L${at(4, 6)}H${n(x - 4)}Z`) +
    fill("pale", `M${at(-6.6, -6)}Q${at(-1, 0)} ${at(-6, 4.4)}Q${at(0, 2)} ${at(6, 4.4)}Q${at(1, 0)} ${at(6.6, -6)}Q${at(0, -3)} ${at(-6.6, -6)}Z`) +
    `<ellipse class="f-seed" cx="${n(x - 0.6)}" cy="${n(y - 0.4)}" rx="1" ry="1.8"/>` +
    line("wood", `M${at(0, -7)}q1 -4 4 -5`, 1.3)
  );
}

function blossom(x: number, y: number, r: number) {
  const petals = [0, 72, 144, 216, 288].map((a, i) => {
    const [px, py] = axis(x, y, a)(r * 0.62);
    return disc(i % 2 ? "pale" : "pink", px, py, r * 0.55);
  });
  return petals.join("") + disc("gold", x, y, r * 0.34);
}

const pod = (x: number, y: number, length: number, bend: number) =>
  line("leaf-lit", `M${p(x, y)}Q${p(x + bend, y + length * 0.5)} ${p(x + bend * 0.4, y + length)}`, 4.6);

const beanFlower = (x: number, y: number) =>
  disc("beet", x - 2, y + 1, 2.6) + disc("beet-dark", x + 1.8, y + 1.6, 2.4) + disc("pink", x + 0.2, y - 1.6, 2.2);

/** A bean vine winding up a pole: the line, and the outermost point of every turn */
function twine(from: number, to: number, height: number, turns: number, sway: number) {
  const points: Point[] = Array.from({ length: turns * 2 + 1 }, (_, i) => {
    const t = i / (turns * 2);
    return [from + (to - from) * t + (i % 2 ? sway : -sway), -height * t];
  });
  let d = `M${n(from)} 0`;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1] ?? points[i];
    d += `Q${p(x, y + height / turns / 4)} ${p((x + nx) / 2, (y + ny) / 2)}`;
  }
  return { d, points };
}

/** Ear of barley at the end of a stalk */
function ear(stalk: Stem, ripe: boolean) {
  const at = axis(...stalk.at(1), stalk.heading(1));
  const grains = ["", ""];
  let whiskers = "";
  for (let i = 0; i < 7; i++) {
    const along = i * 4.4 - 2;
    [-1, 1].forEach((side, k) => {
      const end = at(along + 5, side * (4.2 - i * 0.28));
      grains[k] += `M${p(...at(along, side * 1.4))}L${p(...end)}`;
      if (ripe || i > 2) whiskers += `M${p(...end)}L${p(...at(along + (ripe ? 27 : 17), side * (8.5 - i * 0.7)))}`;
    });
  }
  const tip = `M${p(...at(30))}L${p(...at(34))}`;
  return ripe
    ? line("straw", whiskers, 0.7) + line("straw-dark", grains[0], 3.8) + line("straw", grains[1] + tip, 3.8)
    : line("leaf-lit", whiskers, 0.7) + line("leaf", grains[0], 3.8) + line("leaf-lit", grains[1] + tip, 3.8);
}

/** Trunk, branches and a round crown with loose leaves around its edge */
function tree(
  trunk: { width: number; height: number; branches: Point[] },
  crown: [x: number, y: number, r: number][],
  leaves: (at: Point, angle: number, i: number) => string,
  count: number,
  random: () => number,
) {
  const { width: w, height: h, branches } = trunk;
  let out = fill("wood", `M${n(-w * 1.5)} 0Q${p(-w * 0.6, -h * 0.18)} ${p(-w * 0.55, -h)}H${n(w * 0.55)}Q${p(w * 0.6, -h * 0.18)} ${n(w * 1.5)} 0Z`);
  out += line("wood", branches.map(([x, y]) => `M0 ${n(-h * 0.62)}Q${p(x * 0.3, -h * 0.9)} ${p(x, y)}`).join(""), w * 0.62);
  out += crown.map(([x, y, r]) => disc("leaf-dark", x, y, r)).join("");
  out += crown.map(([x, y, r]) => disc("leaf-mid", x - r * 0.13, y - r * 0.17, r * 0.81)).join("");
  for (let i = 0; i < count; i++) {
    const [x, y, r] = crown[i % crown.length];
    // The golden angle spreads the leaves evenly, and the random part keeps them from lining up
    const angle = i * 137.5 + random() * 40;
    out += leaves(axis(x, y, angle)(r * (0.45 + 0.5 * random())), angle + (random() - 0.5) * 60, i);
  }
  return out;
}

/** The glass bell gardeners put over a plant they are trying out */
function cloche() {
  const w = 42;
  const h = 84;
  const bell = `M${-w} 0V${w - h}A${w} ${w} 0 0 1 ${w} ${w - h}V0Z`;
  return (
    fill("glass", bell) +
    line("glass", `${bell}M${8 - w} ${-h * 0.3}V${w - h}A${w - 8} ${w - 8} 0 0 1 ${20 - w} ${14 - h}`, 1.8) +
    line("glass", `M${-w - 4} 0H${w + 4}`, 3) +
    disc("knob", 0, -h - 5, 5)
  );
}

/* --- The plants --- */

const draw: Record<PlantName, Draw> = {
  apple(stage, random) {
    if (stage === "seed") {
      const s = stem([0, 0], [1, -44], 6);
      const leaves = [[0.42, -58, 19], [0.6, 60, 21], [0.8, -44, 19], [1, 34, 18], [1, -14, 20]];
      return line("stem", s.d, 2.8) + leaves.map(([t, a, l]) => leaf(s.at(t), a, l, l * 0.34, a > 0 ? 3 : -3)).join("") + core(-17, -6);
    }
    const tones = (i: number) => (i % 3 ? "leaf" : "leaf-lit");
    const foliage = (size: number) => (at: Point, angle: number, i: number) => fill(tones(i), leafPath(at, angle, size + (i % 4), size * 0.34));
    if (stage === "growing")
      return (
        tree({ width: 4.4, height: 66, branches: [[-14, -76], [15, -78]] }, [[-17, -74, 17], [17, -76, 17], [0, -94, 18], [0, -78, 19]], foliage(10), 18, random) +
        [[-20, -70], [-6, -88], [14, -72], [20, -86], [2, -102]].map(([x, y]) => blossom(x, y, 4.4)).join("")
      );
    return (
      tree(
        { width: 8, height: 92, branches: [[-26, -104], [28, -106], [0, -126]] },
        [[-32, -98, 25], [33, -100, 26], [-22, -130, 26], [24, -134, 25], [0, -152, 24], [0, -114, 31]],
        foliage(11),
        34,
        random,
      ) +
      [[-38, -88], [-14, -104], [16, -94], [40, -104], [-28, -132], [10, -132], [26, -146], [-6, -156]].map(([x, y]) => fruit(x, y, 6)).join("") +
      fruit(30, -5, 5.6)
    );
  },

  barley(stage, random) {
    if (stage === "seed")
      return blade(-7, -26, 28, "leaf") + blade(-3, -10, 44, "leaf-dark") + blade(2, 6, 52, "leaf") + blade(5, 20, 38, "leaf-dark") + blade(9, 40, 24, "leaf");
    const ripe = stage === "evergreen";
    const size = ripe ? 1.25 : 1;
    const grass: [number, number, number, string][] = [[-10, -46, 46, "leaf"], [9, 50, 44, "leaf-dark"], [-4, -30, 62, "leaf-dark"], [5, 32, 58, "leaf"], [0, 14, 48, "leaf-dark"], [-2, -12, 44, "leaf"]];
    const stalks = ripe
      ? [[-22, -30, 112], [21, 34, 116], [-14, -20, 134], [14, 22, 132], [-7, -9, 150], [8, 12, 148], [0, 2, 158]]
      : [[-12, -22, 76], [11, 24, 78], [-5, -9, 92], [6, 10, 96], [0, 0, 104]];
    return (
      grass.map(([x, a, l, colour]) => blade(x, a, l * size, colour, 5.4, a / 2.4)).join("") +
      stalks
        .map(([x, lean, h]) => {
          const s = cubic([x * 0.4, 0], [x * 0.5, -h * 0.4], [x * 0.6 + lean * 0.3, -h * 0.75], [x + lean * 0.75 + (random() - 0.5) * 4, -h]);
          return line(ripe ? "straw-dark" : "stem", s.d, 1.8) + ear(s, ripe);
        })
        .join("")
    );
  },

  bean(stage, random) {
    if (stage === "seed")
      return (
        line("stem", "M0 0C-3 -16 -4 -26 3 -33C8 -38 13 -34 13 -28", 3.4) +
        '<ellipse class="f-leaf-dark" cx="17" cy="-24" rx="5" ry="9.5" transform="rotate(-24 17 -24)"/><ellipse class="f-leaf" cx="11" cy="-22" rx="5" ry="9.5" transform="rotate(14 11 -22)"/>' +
        leaf([4, -34], -34, 19, 6, -3) +
        leaf([4, -34], 14, 17, 5.4, 2)
      );
    const jitter = (range: number) => (random() - 0.5) * range;
    if (stage === "growing") {
      const vine = twine(0, 0, 104, 4, 5.5);
      const leaves = [[1, 72, 20], [2, -68, 22], [3, 66, 22], [4, -62, 21], [5, 60, 19], [6, -56, 17], [7, 48, 14], [8, -30, 11]];
      return (
        line("wood", "M0 0V-122", 3) +
        line("stem", vine.d, 2.4) +
        leaves.map(([i, a, l]) => heart(vine.points[i], a + jitter(10), l, { curl: a > 0 ? 3 : -3 })).join("") +
        pod(-7, -42, 27, -3) + pod(8, -56, 25, 4) + pod(-6, -70, 20, -3) +
        beanFlower(9, -78) + beanFlower(-8, -92) + beanFlower(6, -100)
      );
    }
    const poles = [[-46, 8], [-17, 3], [17, -3], [46, -8]];
    let vines = "";
    let leaves = "";
    poles.forEach(([foot], k) => {
      const vine = twine(foot, foot * 0.12, 148 - (k % 2) * 14, 5, 4.6);
      vines += vine.d;
      vine.points.slice(1, -1).forEach((point, i) => {
        const side = i % 2 ? -1 : 1;
        leaves += heart(point, side * (62 - i * 2) + jitter(16), 18 - i * 0.75, { stalk: 3, curl: side * 3 });
      });
    });
    return (
      line("wood", `${poles.map(([foot, top]) => `M${foot} 0L${top} -172`).join("")}M-8 -162L8 -166M-8 -166L8 -161`, 2.8) +
      line("stem", vines, 2.2) +
      leaves +
      [[-31, -44, 24, -3], [-12, -58, 26, 4], [22, -40, 25, 3], [33, -58, 22, -4], [-22, -82, 20, 3], [14, -88, 21, -3]].map(([x, y, l, b]) => pod(x, y, l, b)).join("") +
      [[-38, -26], [-6, -34], [12, -66], [38, -30], [-14, -104], [18, -112], [2, -132], [-4, -84]].map(([x, y]) => beanFlower(x, y)).join("")
    );
  },

  bulrush(stage) {
    if (stage === "seed")
      return blade(-8, -24, 32, "leaf", 5.6, -15) + blade(-4, -8, 50, "leaf-dark", 5.6) + blade(1, 4, 58, "leaf", 5.6) + blade(5, 16, 44, "leaf-dark", 5.6, 10) + blade(9, 34, 28, "leaf", 5.6, 20);
    const tall = stage === "evergreen";
    const leaves: [number, number, number, string][] = tall
      ? [[-16, -34, 74, "leaf-dark"], [15, 36, 78, "leaf"], [-10, -22, 104, "leaf"], [10, 22, 108, "leaf-dark"], [-3, -10, 118, "leaf-dark"], [4, 9, 116, "leaf"]]
      : [[-10, -30, 52, "leaf-dark"], [9, 32, 54, "leaf"], [-4, -14, 74, "leaf"], [4, 14, 72, "leaf-dark"], [0, 0, 66, "leaf-dark"]];
    const reeds = tall
      ? [[-16, -30, 122], [15, 30, 130], [-7, -12, 150], [8, 12, 158], [0, 0, 174]]
      : [[-7, -14, 84], [6, 12, 104]];
    return (
      leaves.map(([x, a, l, colour]) => blade(x, a, l, colour, 5.6, a / 1.6)).join("") +
      reeds
        .map(([x, lean, h]) => {
          const s = cubic([x * 0.5, 0], [x * 0.6, -h * 0.4], [x + lean * 0.2, -h * 0.7], [x + lean * 0.7, -h]);
          const [[ax, ay], [bx, by]] = [s.at(0.68), s.at(0.9)];
          return line("stem", s.d, 2) + line("wood", `M${p(ax, ay)}L${p(bx, by)}`, 8.4) + line("nut", `M${p(ax - 1.6, ay - 1)}L${p(bx - 1.6, by)}`, 1.8);
        })
        .join("")
    );
  },

  dandelion(stage) {
    const rosette = (size: number, leaves: number[][]) => leaves.map(([a, l]) => toothed(a, l * size, 7.5 * Math.sqrt(size))).join("");
    if (stage === "seed")
      return rosette(0.8, [[-72, 37], [73, 35], [-46, 36], [49, 38], [-14, 32], [20, 30]]) + line("stem", "M0 0Q3 -12 1 -24", 2.4) + bud(1, -27, 5);
    const leaves = [[-74, 42], [73, 44], [-55, 44], [52, 45], [-33, 36], [30, 34]];
    if (stage === "growing")
      return (
        line("stem", stem([0, 0], [-15, -58], -7).d + stem([0, 0], [17, -90], 9).d + stem([0, 0], [25, -36], 8).d, 2.6) +
        rosette(0.95, leaves) + daisy(-15, -60, 13) + clock(17, -98, 19) + bud(25, -39, 5.5) +
        parachute(44, -112, 56) + parachute(54, -96, 70)
      );
    return (
      line("stem", stem([0, 0], [-26, -92], -10).d + stem([0, 0], [8, -138], 10).d + stem([0, 0], [34, -76], 10).d + stem([0, 0], [-36, -48], -8).d, 2.8) +
      rosette(1.2, leaves) + clock(-26, -100, 19) + daisy(34, -78, 15) + daisy(-37, -50, 12) + clock(8, -150, 25) +
      parachute(42, -168, 48) + parachute(56, -146, 60) + parachute(52, -186, 40) + parachute(36, -128, 70)
    );
  },

  fern(stage, random) {
    if (stage === "seed")
      return blade(-3, -46, 20, "leaf-dark", 5, -3) + blade(4, 52, 17, "leaf", 5, 3) + fiddlehead(5, 26, 5, 9) + fiddlehead(-6, 36, 6.4, -7) + fiddlehead(0, 54, 8.4, 5);
    const full = stage === "evergreen";
    const fronds: [number, number, boolean][] = full
      ? [[-72, 82, true], [74, 80, true], [-54, 104, true], [56, 102, true], [-20, 146, true], [24, 140, true], [-62, 66, false], [62, 64, false], [-36, 122, false], [40, 118, false], [2, 156, false]]
      : [[-64, 62, true], [66, 58, true], [-38, 86, false], [42, 82, false], [-6, 102, false]];
    return (
      fronds.map(([a, l, back]) => frond(a + (random() - 0.5) * 8, l, full ? 16 : 13, back)).join("") +
      (full ? fiddlehead(4, 50, 6, 6) : fiddlehead(4, 40, 6, 6) + fiddlehead(-5, 28, 4.8, -7))
    );
  },

  mushroom(stage) {
    const grass = (blades: number[][]) => blades.map(([x, a, l], i) => blade(x, a, l, i % 2 ? "leaf-dark" : "leaf", 4, a / 8)).join("");
    if (stage === "seed")
      return grass([[-20, -24, 17], [-17, -6, 22], [23, 18, 18]]) + toadstool(13, 20, 21, 5) + toadstool(-11, 17, 16, -8, "gold") + toadstool(1, 34, 27, -3);
    if (stage === "growing")
      return grass([[-34, -20, 22], [-30, -4, 30], [33, 14, 26], [37, 28, 18]]) + toadstool(23, 42, 32, 8) + toadstool(-24, 30, 24, -8, "gold") + toadstool(-1, 80, 56, -4);
    return (
      grass([[-52, -20, 26], [-46, -4, 34], [48, 12, 34], [54, 26, 22], [-8, -8, 26]]) +
      toadstool(-30, 94, 48, -9, "gold") + toadstool(34, 76, 46, 9) + toadstool(0, 142, 82, -2) + toadstool(-44, 42, 28, -10) + toadstool(17, 36, 24, 5, "gold") + toadstool(48, 28, 19, 9)
    );
  },

  oak(stage, random) {
    if (stage === "seed") {
      const s = stem([-1, -5], [3, -38], -5);
      return line("stem", s.d, 2.6) + oakLeaf(s.at(0.62), -66, 21) + oakLeaf(s.at(1), -48, 25) + oakLeaf(s.at(1), 60, 25) + oakLeaf(s.at(1), 8, 29) + acorn(-4, -6, 78);
    }
    if (stage === "growing") {
      const s = stem([0, 0], [2, -82], -5);
      let out = line("wood", s.d, 4);
      for (const [t, a, l] of [[0.34, -62, 18], [0.5, 60, 20], [0.68, -48, 18], [0.84, 44, 15]]) {
        const from = s.at(t);
        const end = axis(...from, a)(l);
        out += line("wood", `M${p(...from)}L${p(...end)}`, 2.2) + oakLeaf(end, a - 42, 20) + oakLeaf(end, a + 44, 20) + oakLeaf(end, a, 24);
      }
      return out + oakLeaf(s.at(1), -56, 22) + oakLeaf(s.at(1), 54, 22) + oakLeaf(s.at(1), -2, 28);
    }
    const loose = (at: Point, angle: number, i: number) => oakLeaf(at, angle, 14, i % 3 ? BRIGHT : GREEN);
    return (
      tree(
        { width: 10, height: 84, branches: [[-28, -96], [30, -96], [2, -118]] },
        [[-36, -88, 24], [37, -90, 24], [-26, -120, 27], [28, -122, 26], [0, -140, 26], [0, -104, 31]],
        loose,
        20,
        random,
      ) + acorn(-32, -76, 180, 0.8) + acorn(18, -92, 172, 0.8) + acorn(42, -74, 186, 0.8) + acorn(30, -4, 100, 0.9)
    );
  },

  sunflower(stage, random) {
    if (stage === "seed") {
      const s = stem([0, 0], [2, -36], -5);
      const top = s.at(1);
      const husk = axis(26, -42, 62);
      const at = (along: number, across: number) => p(...husk(along, across));
      return (
        line("stem", s.d, 3) +
        leaf(top, -20, 15, 4.4, -2) + leaf(top, 24, 13, 4, 2) + leaf(top, -76, 25, 8.5, 3) + leaf(top, 70, 24, 8.5, -3) +
        fill("seed", `M${at(0, 0)}C${at(2, 5)} ${at(9, 4)} ${at(13, 0)}C${at(9, -4)} ${at(2, -5)} ${at(0, 0)}Z`) +
        line("pale", `M${at(2.4, 1.2)}L${at(10, 0.5)}M${at(2.4, -1.4)}L${at(10, -0.6)}`, 0.9)
      );
    }
    const open = stage === "evergreen";
    const top: Point = open ? [-6, -146] : [4, -92];
    const s = stem([0, 0], top, open ? 9 : -6);
    const leaves = open
      ? [[0.12, -78, 33], [0.2, 74, 35], [0.36, -66, 36], [0.52, 58, 28], [0.62, -58, 31], [0.78, 50, 22], [0.84, -48, 20]]
      : [[0.14, -76, 28], [0.28, 70, 31], [0.48, -62, 29], [0.64, 56, 25], [0.8, -48, 18]];
    let out = "";
    if (open) {
      const side = stem(s.at(0.42), [32, -104], 12);
      out += line("stem", side.d, 3) + heart(side.at(0.55), 96, 19, { stalk: 3, curl: 3 });
    }
    out += line("stem", s.d, open ? 5 : 4.2);
    out += leaves.map(([t, a, l]) => heart(s.at(t), a + (random() - 0.5) * 10, l, { stalk: 5, curl: a > 0 ? 4 : -4 })).join("");
    if (open) return out + sunflowerHead([32, -109], 19, 14, 24) + sunflowerHead([top[0], top[1] - 6], 31, 18, -8);
    const head: Point = [top[0], top[1] - 5];
    const fan = (from: number, step: number, count: number, length: number, width: number, tones: Tones) =>
      Array.from({ length: count }, (_, i) => leaf(head, from + i * step, length, width, 0, tones)).join("");
    return out + fan(-120, 30, 9, 17, 4.6, GREEN) + fan(-78, 26, 7, 14, 4, ["gold-dark", "gold"]) + fan(-60, 30, 5, 11, 4, GREEN);
  },
};

/** The plant for a note that doesn't name one: always the same for the same file name */
export const plantFor = (slug: string): PlantName => PLANTS[hash(slug) % PLANTS.length];

/** SVG markup for a plant, to put inside an `<svg>`. `slug` varies the small details. */
export function drawPlant(name: PlantName, stage: PlantStage, slug: string): string {
  const random = seeded(slug);
  if (stage === "experimental") return draw[name]("seed", random) + cloche();
  return draw[name](stage, random);
}

/** Path of the fine roots right under a plant, down from (0, 0) */
export function rootlets(slug: string): string {
  const random = seeded(`${slug} roots`);
  return Array.from({ length: 7 }, (_, i) => {
    const spread = i - 3 + (random() - 0.5) * 0.8;
    const reach = 12 + random() * 12 - Math.abs(spread) * 1.5;
    return `M0 0Q${p(spread * 1.6, reach * 0.5)} ${p(spread * 6.5, reach)}`;
  }).join("");
}
