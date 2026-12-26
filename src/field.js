// The hidden fertility of a field, in units of the plot standard deviation.
import { normal, random, range } from "./rng.js";

/**
 * slope: strength of a straight trend down the rows and along the columns (difference between the
 * two ends), bumps: standard deviation of smooth hills, lanes: standard deviation between rows.
 */
export function makeField(R, C, { rows = 0, columns = 0, bumps = 0, lanes = 0 }, seed) {
  const u = random(seed);
  const [a, b] = [u() < 0.5 ? -1 : 1, u() < 0.5 ? -1 : 1];
  const hills = range(5).map(() => ({
    r: u() * (R - 1),
    c: u() * (C - 1),
    w: 1.1 + 1.4 * u(),
    h: normal(u),
  }));
  const lane = range(R).map(() => lanes * normal(u));
  const F = range(R).map((r) =>
    range(C).map((c) => {
      const hill = hills.reduce(
        (s, k) => s + k.h * Math.exp(-((r - k.r) ** 2 + (c - k.c) ** 2) / (2 * k.w ** 2)),
        0,
      );
      return (
        a * rows * (R > 1 ? r / (R - 1) - 0.5 : 0) +
        b * columns * (C > 1 ? c / (C - 1) - 0.5 : 0) +
        bumps * hill +
        lane[r]
      );
    }),
  );
  const m = F.flat().reduce((s, x) => s + x, 0) / (R * C);
  return F.map((r) => r.map((x) => x - m));
}
