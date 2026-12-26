// What a layout is worth on a field. Exact for the error, simulated for the tests.
import { normal, range } from "./rng.js";

export function inverse(A) {
  const n = A.length;
  const M = A.map((r, i) => [...r, ...range(n).map((j) => +(i === j))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-9) return null;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c];
    for (let j = c; j < 2 * n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++)
      if (r !== c && M[r][c]) {
        const f = M[r][c];
        for (let j = c; j < 2 * n; j++) M[r][j] -= f * M[c][j];
      }
  }
  return M.map((r) => r.slice(n));
}

/** Orthonormal basis of the columns, by Gram and Schmidt. */
function basis(columns) {
  const out = [];
  for (const c of columns) {
    let x = c.slice();
    for (let twice = 0; twice < 2; twice++)
      for (const q of out) {
        const d = x.reduce((s, a, i) => s + a * q[i], 0);
        x = x.map((a, i) => a - d * q[i]);
      }
    const n = Math.sqrt(x.reduce((s, a) => s + a * a, 0));
    if (n > 1e-7) out.push(x.map((a) => a / n));
  }
  return out;
}

/**
 * Least squares for `v` treatments after removing nuisance columns.
 * t: treatment of each unit; Z: list of nuisance columns. Returns null if some comparison is lost.
 */
export function estimator(t, Z, v) {
  const n = t.length;
  const Q = basis([new Array(n).fill(1), ...Z]);
  const X = range(v).map((k) => t.map((a) => +(a === k)));
  const R = X.map((x) =>
    Q.reduce((y, q) => {
      const d = x.reduce((s, a, i) => s + a * q[i], 0);
      return y.map((a, i) => a - d * q[i]);
    }, x),
  );
  const C = R.map((x) => R.map((y) => x.reduce((s, a, i) => s + a * y[i], 0)));
  const I = inverse(C.map((r) => r.map((a) => a + 1 / v)));
  if (!I || I.some((r) => r.some((a) => Math.abs(a) > 1e5))) return null;
  const A = I.map((r) => range(n).map((i) => r.reduce((s, a, k) => s + (a - 1 / v) * R[k][i], 0)));
  return { A, R, Q, df: n - Q.length - (v - 1), v, n };
}

/** Nuisance columns of a grid layout: rows, columns, both or none. */
export function blocksOf(units, analysis) {
  const cols = [];
  if (analysis === "rows" || analysis === "both")
    for (const r of new Set(units.map((q) => q.r))) cols.push(units.map((q) => +(q.r === r)));
  if (analysis === "columns" || analysis === "both")
    for (const c of new Set(units.map((q) => q.c))) cols.push(units.map((q) => +(q.c === c)));
  return cols;
}

/**
 * Root mean square error of a treatment difference: what the field adds plus random error.
 * f: fertility of each unit; noise: standard deviation of a plot.
 */
export function trueError(E, f, noise = 1) {
  if (!E) return Infinity;
  const { A, v } = E;
  const wrong = A.map((a) => a.reduce((s, x, i) => s + x * f[i], 0));
  const random_ = A.reduce((s, a) => s + a.reduce((q, x) => q + x * x, 0), 0) * noise ** 2;
  return Math.sqrt((2 / (v - 1)) * (wrong.reduce((s, x) => s + x * x, 0) + random_));
}

/** F statistic of one harvest. */
function ratio(E, y) {
  const e = E.A.map((a) => a.reduce((s, x, i) => s + x * y[i], 0));
  const treat = E.R.reduce((s, r, k) => s + e[k] * r.reduce((q, x, i) => q + x * y[i], 0), 0);
  let rest = y.reduce((s, x) => s + x * x, 0) - treat;
  for (const q of E.Q) rest -= q.reduce((s, x, i) => s + x * y[i], 0) ** 2;
  return treat / (E.v - 1) / (rest / E.df);
}

/** The value that F exceeds in 5 % of the trials on an even field without effects. */
export function critical(E, u, draws = 1500) {
  const F = range(draws).map(() =>
    ratio(
      E,
      range(E.n).map(() => normal(u)),
    ),
  );
  return F.sort((a, b) => a - b)[Math.floor(0.95 * draws)];
}

/** How often the F test finds something, with the given effects on this field. */
export function discoveries(E, f, t, effects, noise, u, draws = 600, limit = critical(E, u)) {
  if (!E || E.df < 1) return NaN;
  let n = 0;
  for (let k = 0; k < draws; k++)
    n +=
      ratio(
        E,
        f.map((x, i) => x + effects[t[i]] + noise * normal(u)),
      ) > limit;
  return n / draws;
}
