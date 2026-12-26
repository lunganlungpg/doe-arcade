import assert from "node:assert/strict";
import { test } from "node:test";
import * as G from "../src/index.js";

const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);
const level = (id) => G.LEVELS.find((l) => l.id === id);

test("estimator: least squares, checked by its own properties", () => {
  const u = G.random(1);
  const units = G.range(24).map((i) => ({
    r: Math.floor(i / 6),
    c: i % 6,
    t: Math.floor(u() * 3),
  }));
  const t = units.map((q) => q.t);
  const Z = G.blocksOf(units, "both");
  const E = G.estimator(t, Z, 3);
  // rows and columns must not matter, and pure treatment effects must come out exactly
  const y = units.map((q) => 5 * q.r - 2 * q.c + [1, 0, -1][q.t]);
  E.A.map((a) => a.reduce((s, x, i) => s + x * y[i], 0)).forEach((x, k) =>
    near(x, [1, 0, -1][k], 1e-9),
  );
  assert.equal(E.df, 24 - 1 - 3 - 5 - 2);
  assert.equal(G.estimator([0, 0, 1, 1], [[1, 1, 0, 0]], 2), null);
});

test("the stated error is the real one", () => {
  const L = level("hill");
  const h = G.prepare(L, 5);
  const { grid } = G.blockBot(L, G.random(2));
  const units = G.unitsOf(L, h, grid);
  const E = G.estimator(
    units.map((q) => q.t),
    G.blocksOf(units, "columns"),
    4,
  );
  const f = units.map((q) => h.F[q.r][q.c]);
  const u = G.random(3);
  let s = 0;
  const runs = 20000;
  for (let k = 0; k < runs; k++) {
    const y = f.map((x) => x + G.normal(u));
    const e = E.A.map((a) => a.reduce((q, x, i) => q + x * y[i], 0));
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) s += (e[i] - e[j]) ** 2 / 6;
  }
  near(Math.sqrt(s / runs) / G.trueError(E, f), 1, 0.02);
});

test("the test keeps 5 % on an even field", () => {
  const E = G.estimator(
    G.range(20).map((i) => i % 4),
    [],
    4,
  );
  const u = G.random(9);
  near(G.critical(E, u, 20000), 3.2389, 0.12); // F(3, 16)
  const zero = new Array(20).fill(0);
  near(
    G.discoveries(
      E,
      zero,
      G.range(20).map((i) => i % 4),
      [0, 0, 0, 0],
      1,
      u,
      8000,
      3.2389,
    ),
    0.05,
    0.01,
  );
});

test("season 1: all of a variety on one side is rejected, even blocks are accepted", () => {
  const L = level("hill");
  const h = G.prepare(L, 11);
  const bots = G.botErrors(L, h);
  const lazy = G.range(4).map(() => G.range(8).map((c) => Math.floor(c / 2)));
  const bad = G.judge(L, h, lazy, "none");
  assert.ok(bad.falseAlarms > 0.25);
  assert.equal(G.review(L, bad, bots).verdict, "reject");
  const good = G.evenBot(L, G.random(1));
  assert.equal(G.review(L, G.judge(L, h, good.grid, good.analysis), bots).verdict, "accept");
});

test("season 2: the Latin square beats rows only and columns only", () => {
  const L = level("slope");
  const h = G.prepare(L, 3);
  const latin = G.range(5).map((r) => G.range(5).map((c) => (2 * r + c) % 5));
  const both = G.judge(L, h, latin, "both", { tests: false }).error;
  const bots = G.botErrors(L, h);
  assert.ok(both < 0.75 * bots[1].error && both < 0.75 * bots[0].error);
});

test("season 3: plots inside a lane are not replicates", () => {
  const L = level("lanes");
  let [lanes, plots] = [0, 0];
  for (let s = 1; s <= 60; s++) {
    const h = G.prepare(L, s);
    const { grid } = G.randomBot(L, G.random(s));
    const [a, b] = ["lanes", "plots"].map((x) => G.judge(L, h, grid, x));
    assert.equal(a.error, b.error); // the estimate is the same, only the claim differs
    assert.ok(b.reasons.includes("pseudoreplication"));
    lanes += a.falseAlarms / 60;
    plots += b.falseAlarms / 60;
  }
  assert.ok(plots > 2 * lanes && plots > 0.15, `${lanes} and ${plots}`);
});

test("season 4: the storm takes the plots, the net keeps them", () => {
  const L = level("hail");
  const h = G.prepare(L, 2);
  const grid = G.range(6).map((r) => G.range(6).map((c) => (r + c) % 4));
  assert.equal(G.unitsOf(L, h, grid).length, 30);
  assert.equal(G.unitsOf(L, h, grid, { insured: true }).length, 36);
});

test("season 5: the order ABCD, BCDA, ... is a trap", () => {
  const L = level("carry");
  const h = G.prepare(L, 4);
  const cyclic = G.range(8).map((r) => G.range(4).map((c) => (r + c) % 4));
  const eve = G.evenBot(L, G.random(1)).grid;
  const [a, b] = [cyclic, eve].map((g) => G.judge(L, h, g, "both", { tests: false }).error);
  assert.ok(a > 1.5 * b, `${a} and ${b}`);
  // every treatment follows every other one equally often
  const pairs = {};
  eve.forEach((r) =>
    r.slice(1).forEach((t, i) => (pairs[r[i] + "" + t] = (pairs[r[i] + "" + t] ?? 0) + 1)),
  );
  assert.deepEqual(new Set(Object.values(pairs)), new Set([2]));
  assert.equal(Object.keys(pairs).length, 12);
});

test("layouts of all bots fit the rules", () => {
  for (const L of [...G.LEVELS, G.mystery(1), G.mystery(2), G.mystery(3)])
    for (const bot of Object.values(G.BOTS)) {
      const { grid } = bot(L, G.random(7));
      assert.equal(grid.length, L.R);
      assert.ok(grid.every((r) => r.length === L.C));
      const x = grid.flat().filter((t) => t !== null);
      assert.ok(x.every((t) => t >= 0 && t < L.v));
      const n = G.range(L.v).map((k) => x.filter((t) => t === k).length);
      assert.ok(Math.max(...n) - Math.min(...n) <= 1, L.id);
    }
});

test("a career: the same seed, the same story; coins and lives add up", () => {
  const run = () => {
    let g = G.newCareer(42);
    const seen = [];
    while (!g.over) {
      const { grid, analysis } = G.evenBot(G.levelOf(g), G.random(g.season));
      const { state, report } = G.play(g, grid, analysis);
      assert.equal(state.coins, g.coins - report.cost + report.income);
      seen.push(report.points);
      g = state;
      if (!g.over) g = G.take(g, G.offers(g)[0]);
    }
    return [g, seen];
  };
  const [g, a] = run();
  assert.deepEqual(run()[1], a);
  assert.ok(g.won && g.score > 3500);
  assert.throws(() => G.play(g, [], "none"));
});

test("three rejections end a career, and the purse is a limit", () => {
  let g = G.newCareer(5);
  const lazy = (L) =>
    G.range(L.R).map((r) =>
      G.range(L.C).map((c) => (L.lanes ? +(r > 3) : r === 0 && c < 2 ? 0 : null)),
    );
  while (!g.over) {
    g = G.play(g, lazy(G.levelOf(g)), "plots").state;
  }
  assert.ok(!g.won && g.lives === 0 && g.score === 0);
  const poor = { ...G.newCareer(5), coins: 3 };
  assert.throws(() => G.play(poor, G.evenBot(G.levelOf(poor), G.random(1)).grid, "both"), /coins/);
});

test("helpers", () => {
  const g = G.newCareer(1);
  assert.equal(G.take(g, "grant").coins, g.coins + 15);
  near(G.take(g, "scales").noise, 0.8, 1e-12);
  assert.ok(G.take(g, "map").next.map);
  assert.equal(G.take({ ...g, lives: 1 }, "friend").lives, 2);
  for (let s = 0; s < 20; s++) {
    const o = G.offers({ ...G.newCareer(s), season: 1 });
    assert.equal(new Set(o).size, 3);
    assert.ok(!o.includes("insurance") && !o.includes("friend"));
  }
});

test("the mystery field of a day is the same for everybody", () => {
  const seed = G.seedOf("2026-12-26");
  assert.deepEqual(G.mystery(seed), G.mystery(G.seedOf("2026-12-26")));
  assert.notEqual(seed, G.seedOf("2026-12-27"));
  const L = G.mystery(seed);
  const { grid, analysis } = G.evenBot(L, G.random(1));
  const a = G.playMystery(seed, grid, analysis).report;
  assert.equal(a.points, G.playMystery(seed, grid, analysis).report.points);
});

test("a challenge gives a friend the same career", () => {
  const strategy = (g) => G.evenBot(G.levelOf(g), G.random(g.season));
  const run = (seed) => {
    let g = G.newCareer(seed);
    while (!g.over) {
      const { grid, analysis } = strategy(g);
      const { state } = G.play(g, grid, analysis);
      g = state.over ? state : G.take(state, G.offers(state)[0]);
    }
    return g;
  };
  const mine = run(4711);
  const c = G.readChallenge("#" + G.challenge(mine));
  assert.deepEqual(c, { seed: 4711, points: mine.score });
  assert.deepEqual(run(c.seed), mine);
  assert.deepEqual(G.readChallenge("#field=12"), { seed: 12, points: 0 });
  for (const bad of ["", "#play", "#field=x.3", "#field=1.99999", "#field=1234567890"])
    assert.equal(G.readChallenge(bad), null);
});

test("a stored career continues where it was", () => {
  let g = G.newCareer(8);
  const { grid, analysis } = G.evenBot(G.levelOf(g), G.random(1));
  g = G.play(g, grid, analysis).state;
  const back = G.restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(back, JSON.parse(JSON.stringify(g)));
  assert.deepEqual(G.offers(back), G.offers(g));
  for (const bad of [null, {}, { ...g, lives: 9 }, { ...g, season: 7 }, { ...g, over: true }])
    assert.equal(G.restore(bad), null);
});
