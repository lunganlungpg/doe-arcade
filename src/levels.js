// The five seasons and the mystery field: what is known, what is hidden, what can go wrong.
import { makeField } from "./field.js";
import { normal, random, range, shuffled } from "./rng.js";
import { blocksOf, critical, discoveries, estimator, trueError } from "./trial.js";

export const LETTERS = "ABCDEF";

export const LEVELS = [
  {
    id: "hill",
    name: "The hillside",
    story:
      "Four new wheats. The farmer says that the soil gets better along the hill, but not in which direction.",
    lesson: "Give every variety its share of good and bad land. Then tell the analysis about it.",
    R: 4,
    C: 8,
    v: 4,
    plots: 24,
    field: { columns: 3.2, bumps: 0.4 },
    hint: "columns",
    effect: 1.9,
  },
  {
    id: "slope",
    name: "Two slopes",
    story:
      "Five barleys on a square field that falls towards one corner. One kind of block will not do.",
    lesson: "Every barley once in every row and once in every column: a Latin square.",
    R: 5,
    C: 5,
    v: 5,
    plots: 25,
    field: { rows: 3, columns: 3, bumps: 0.3 },
    effect: 2.1,
  },
  {
    id: "lanes",
    name: "The irrigation trap",
    story:
      "Wet or dry? The pipe waters whole lanes, never single plots. The technician would like the wet lanes all together at the top.",
    lesson:
      "Water was given to lanes, so lanes are the replicates. Plots inside a lane are only samples.",
    R: 8,
    C: 4,
    v: 2,
    plots: 8,
    cost: 3,
    lanes: true,
    field: { rows: 2.4, lanes: 0.45, bumps: 0.2 },
    effect: 2,
  },
  {
    id: "hail",
    name: "Hail season",
    story:
      "Four potatoes, and the forecast is bad. A storm will destroy a patch of two by three plots somewhere.",
    lesson: "Spread the replicates. If a variety stands together, one storm can take most of it.",
    R: 6,
    C: 6,
    v: 4,
    plots: 28,
    field: { columns: 1.8, bumps: 0.7 },
    hail: [2, 3],
    effect: 1.9,
  },
  {
    id: "carry",
    name: "What the last crop left",
    story:
      "Four manures in turn on the same plots, four seasons. Each one also feeds the next season a little.",
    lesson:
      "Every manure should follow every other one equally often. In ABCD, BCDA, CDAB, DABC each always has the same neighbour.",
    R: 8,
    C: 4,
    v: 4,
    plots: 32,
    seasons: true,
    field: { lanes: 1.4 },
    effect: 1.4,
  },
];

/** A new field every day, the same for everybody. */
export function mystery(seed) {
  const u = random(seed);
  const [R, C, v] = [
    [5, 6, 5],
    [6, 6, 6],
    [4, 8, 4],
    [6, 5, 5],
    [5, 8, 4],
  ][Math.floor(u() * 5)];
  const field = {
    rows: 3.4 * u(),
    columns: 3.4 * u(),
    bumps: 0.3 + 0.9 * u(),
    lanes: u() < 0.3 ? 0.8 : 0,
  };
  return {
    id: "mystery",
    name: "Mystery field",
    story: `${v} varieties, nobody knows this field. Everybody in the world gets the same one today.`,
    lesson: "If you know nothing, be even in both directions and randomise the rest.",
    R,
    C,
    v,
    plots: R * C,
    field,
    effect: 1.6,
    hail: u() < 0.35 ? [2, 2] : null,
  };
}

/** Everything that is fixed before the player starts, but hidden. */
export function prepare(level, seed) {
  const u = random(seed ^ 0x5bd1e995);
  const F = makeField(level.R, level.C, level.field, seed);
  const raw = shuffled(range(level.v), u).map((k) => k - (level.v - 1) / 2);
  const size = Math.max(...raw) - Math.min(...raw) || 1;
  const effects = raw.map((x) => (x * level.effect) / size);
  const left = range(level.v).map(() => 0.9 * normal(u));
  let storm = null;
  if (level.hail) {
    const [h, w] = level.hail;
    storm = {
      r: Math.floor(u() * (level.R - h + 1)),
      c: Math.floor(u() * (level.C - w + 1)),
      h,
      w,
    };
  }
  return { F, effects, left, storm };
}

/** Units with a treatment that survive the storm. grid: R x C, null = empty. */
export function unitsOf(level, hidden, grid, { insured = false } = {}) {
  const units = [];
  grid.forEach((row, r) =>
    row.forEach((t, c) => {
      if (t === null) return;
      const s = hidden.storm;
      const hit = s && !insured && r >= s.r && r < s.r + s.h && c >= s.c && c < s.c + s.w;
      if (!hit) units.push({ r, c, t });
    }),
  );
  return units;
}

/**
 * Judge a layout.
 * grid: treatment numbers; analysis: 'none' | 'rows' | 'columns' | 'both', for the lanes
 * 'lanes' | 'plots'. perks: { noise, insured }.
 */
export function judge(
  level,
  hidden,
  grid,
  analysis,
  { noise = 1, insured = false, seed = 1, tests = true } = {},
) {
  const u = random(seed);
  const units = unitsOf(level, hidden, grid, { insured });
  const count = range(level.v).map((k) => units.filter((q) => q.t === k).length);
  const out = {
    units: units.length,
    count,
    error: Infinity,
    falseAlarms: NaN,
    power: NaN,
    reasons: [],
  };
  if (count.some((x) => x === 0)) {
    out.reasons.push("missing");
    return out;
  }
  if (level.lanes) return judgeLanes(level, hidden, grid, analysis, noise, u, out, tests);
  const t = units.map((q) => q.t);
  let f = units.map((q) => hidden.F[q.r][q.c]);
  let Z = blocksOf(units, analysis);
  if (level.seasons) {
    // plots and seasons are always removed, and what the season before has left is estimated
    Z = blocksOf(units, "both");
    const before = units.map((q) => (q.c > 0 ? grid[q.r][q.c - 1] : null));
    for (let k = 0; k < level.v; k++) Z.push(before.map((b) => +(b === k)));
    f = f.map((x, i) => x + (before[i] === null ? 0 : hidden.left[before[i]]));
  }
  const E = estimator(t, Z, level.v);
  if (!E) {
    out.reasons.push("confounded");
    return out;
  }
  out.error = trueError(E, f, noise);
  if (E.df < 1) out.reasons.push("no error left");
  else if (tests) {
    const limit = critical(E, u);
    out.falseAlarms = discoveries(
      E,
      f,
      t,
      hidden.effects.map(() => 0),
      noise,
      u,
      600,
      limit,
    );
    out.power = discoveries(E, f, t, hidden.effects, noise, u, 600, limit);
  }
  return out;
}

function judgeLanes(level, hidden, grid, analysis, noise, u, out, tests) {
  const lanes = grid.map((row, r) => ({ r, t: row[0] })).filter((q) => q.t !== null);
  const t = lanes.map((q) => q.t);
  const lane = lanes.map((q) => hidden.F[q.r].reduce((s, x) => s + x, 0) / level.C);
  // neighbouring lanes in pairs are blocks if each pair has both treatments
  const pairs =
    lanes.length === level.R && range(level.R / 2).every((k) => t[2 * k] !== t[2 * k + 1]);
  const Z = pairs
    ? range(level.R / 2).map((k) => lanes.map((q) => +(Math.floor(q.r / 2) === k)))
    : [];
  const E = estimator(t, Z, 2);
  const sd = noise / Math.sqrt(level.C);
  if (!E) {
    out.reasons.push("confounded");
    return out;
  }
  out.units = lanes.length;
  out.count = range(2).map((k) => t.filter((x) => x === k).length);
  out.error = trueError(E, lane, sd);
  out.pairs = pairs;
  if (E.df < 1) {
    out.reasons.push("no error left");
    return out;
  }
  if (!tests) return out;
  const many = 600;
  if (analysis === "lanes") {
    const limit = critical(E, u);
    out.falseAlarms = discoveries(E, lane, t, [0, 0], sd, u, many, limit);
    out.power = discoveries(E, lane, t, hidden.effects, sd, u, many, limit);
    return out;
  }
  // every plot counted as a replicate
  const units = grid.flatMap((row, r) =>
    row[0] === null ? [] : row.map((k, c) => ({ r, c, t: k })),
  );
  const W = estimator(
    units.map((q) => q.t),
    [],
    2,
  );
  const f = units.map((q) => hidden.F[q.r][q.c]);
  const limit = critical(W, u);
  out.falseAlarms = discoveries(
    W,
    f,
    units.map((q) => q.t),
    [0, 0],
    noise,
    u,
    many,
    limit,
  );
  out.power = discoveries(
    W,
    f,
    units.map((q) => q.t),
    hidden.effects,
    noise,
    u,
    many,
    limit,
  );
  out.reasons.push("pseudoreplication");
  return out;
}
