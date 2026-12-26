// The competition. Bots know the story, not the hidden field.
import { judge } from "./levels.js";
import { random, range, shuffled } from "./rng.js";

const empty = (L) => range(L.R).map(() => new Array(L.C).fill(null));

/** Everything in random order, no blocks. */
export function randomBot(L, u) {
  const g = empty(L);
  if (L.lanes) {
    const t = shuffled(
      range(L.R).map((i) => i % 2),
      u,
    );
    return { grid: g.map((_, r) => new Array(L.C).fill(t[r])), analysis: "lanes" };
  }
  const n = Math.min(L.plots, L.R * L.C);
  const cells = shuffled(range(L.R * L.C), u).slice(0, n);
  const t = shuffled(
    range(n).map((i) => i % L.v),
    u,
  );
  cells.forEach((k, i) => (g[Math.floor(k / L.C)][k % L.C] = t[i]));
  return { grid: g, analysis: "none" };
}

/** Random complete blocks: neighbouring plots, row by row. */
export function blockBot(L, u) {
  const g = empty(L);
  if (L.lanes) {
    for (let r = 0; r < L.R; r += 2) shuffled([0, 1], u).forEach((t, i) => g[r + i].fill(t));
    return { grid: g, analysis: "lanes" };
  }
  if (L.seasons) return { grid: range(L.R).map(() => shuffled(range(L.v), u)), analysis: "both" };
  // if the story says that the soil changes along the columns, each column is a block
  if (L.C % L.v === 0 && !(L.hint === "columns" && L.R % L.v === 0)) {
    const rows = Math.floor(L.plots / L.C);
    for (let r = 0; r < rows; r++)
      range(L.C / L.v).forEach((b) =>
        shuffled(range(L.v), u).forEach((t, i) => (g[r][b * L.v + i] = t)),
      );
    return { grid: g, analysis: "rows" };
  }
  if (L.R % L.v === 0) {
    const cols = Math.floor(L.plots / L.R);
    for (let c = 0; c < cols; c++)
      range(L.R / L.v).forEach((b) =>
        shuffled(range(L.v), u).forEach((t, i) => (g[b * L.v + i][c] = t)),
      );
    return { grid: g, analysis: "columns" };
  }
  // no row or column fits: blocks run on around the corner, like a snake
  const n = Math.floor(L.plots / L.v) * L.v;
  let order = [];
  while (order.length < n) order = [...order, ...shuffled(range(L.v), u)];
  order.forEach((t, k) => {
    const r = Math.floor(k / L.C);
    g[r][r % 2 ? L.C - 1 - (k % L.C) : k % L.C] = t;
  });
  return { grid: g, analysis: "rows" };
}

/**
 * The strongest bot: as even as possible over rows, columns and neighbours, by exchanges from a
 * random start. For seasons it takes a design in which every treatment follows every other one.
 */
export function evenBot(L, u) {
  if (L.lanes) return blockBot(L, u);
  if (L.seasons) {
    const name = shuffled(range(4), u);
    const W = ["ABDC", "BCAD", "CDBA", "DACB"].map((r) =>
      [...r].map((x) => name["ABCD".indexOf(x)]),
    );
    return { grid: [...shuffled(W, u), ...shuffled(W, u)], analysis: "both" };
  }
  const n = Math.min(L.plots, L.R * L.C);
  // which plots: whole columns or rows first, so that the used land is a rectangle if possible
  const cells = range(L.R * L.C).map((k) => [Math.floor(k / L.C), k % L.C]);
  if (n < L.R * L.C) cells.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const use = cells.slice(0, n);
  const t = shuffled(
    range(n).map((i) => i % L.v),
    u,
  );
  const cost = () => {
    const [row, col] = [range(L.R), range(L.C)].map((x) => x.map(() => new Array(L.v).fill(0)));
    use.forEach(([r, c], i) => {
      row[r][t[i]]++;
      col[c][t[i]]++;
    });
    let s = 0;
    for (const x of [...row, ...col]) for (const y of x) s += y * y;
    const at = new Map(use.map(([r, c], i) => [r * 99 + c, t[i]]));
    use.forEach(([r, c], i) => {
      if (at.get(r * 99 + c + 1) === t[i]) s += 0.6;
      if (at.get((r + 1) * 99 + c) === t[i]) s += 0.6;
    });
    return s;
  };
  let best = cost();
  for (let pass = 0; pass < 12; pass++) {
    let better = false;
    for (const i of shuffled(range(n), u))
      for (let j = 0; j < n; j++) {
        if (t[i] === t[j]) continue;
        [t[i], t[j]] = [t[j], t[i]];
        const c = cost();
        if (c < best - 1e-9) {
          best = c;
          better = true;
        } else [t[i], t[j]] = [t[j], t[i]];
      }
    if (!better) break;
  }
  const g = empty(L);
  use.forEach(([r, c], i) => (g[r][c] = t[i]));
  return { grid: g, analysis: "both" };
}

export const BOTS = { "Random Rob": randomBot, "Blocky Bea": blockBot, "Even Eve": evenBot };

/** Typical error of each bot on this field: root mean square over several of its layouts. */
export function botErrors(L, hidden, options = {}, tries = 25) {
  return Object.entries(BOTS).map(([name, bot], b) => {
    const e = [];
    for (let k = 0; k < tries; k++) {
      const { grid, analysis } = bot(L, random(7919 * k + 31 * b + 5));
      const x = judge(L, hidden, grid, analysis, {
        ...options,
        insured: false,
        tests: false,
      }).error;
      if (Number.isFinite(x)) e.push(x * x);
    }
    return {
      name,
      error: e.length ? Math.sqrt(e.reduce((s, x) => s + x, 0) / e.length) : Infinity,
    };
  });
}
