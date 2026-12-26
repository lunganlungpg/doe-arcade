// Rebuild results/ and assets/: node examples/run.js [--quick]
import * as G from "../src/index.js";
import { BLUE, GREY, ORANGE, QUICK, save, table, text } from "./figs.js";

const { range } = G;

/** The layout that is easiest to sow: everything of one kind together. */
const lazyBot = (L) => ({
  grid: range(L.R).map((r) =>
    range(L.C).map((c) => {
      if (L.lanes) return +(r >= L.R / 2);
      if (L.seasons) return (r + c) % 4;
      const k = Math.floor((c * L.v) / L.C);
      return r < Math.ceil(L.plots / L.C) ? k : null;
    }),
  ),
  analysis: L.lanes ? "plots" : "none",
});
const PLAYERS = {
  "all of a kind together": lazyBot,
  "Random Rob": G.randomBot,
  "Blocky Bea": G.blockBot,
  "Even Eve": G.evenBot,
};

// 1. How precise is each layout, on 200 fields of each season?
const precise = G.LEVELS.map((L) => {
  const row = { season: L.name };
  for (const [name, bot] of Object.entries(PLAYERS)) {
    const e = range(QUICK ? 5 : 200).map((s) => {
      const { grid, analysis } = bot(L, G.random(s * 13 + 1));
      return G.judge(L, G.prepare(L, s + 1), grid, analysis, { tests: false }).error;
    });
    row[name] = Math.sqrt(e.reduce((a, x) => a + x * x, 0) / e.length);
  }
  return row;
});
table("precision", precise, 3);

// 2. Whole careers
const career = Object.entries(PLAYERS).map(([name, bot]) => {
  let [won, score, accepted, papers] = [0, 0, 0, 0];
  const N = QUICK ? 1 : 60;
  for (let s = 1; s <= N; s++) {
    let g = G.newCareer(s);
    while (!g.over) {
      const L = G.levelOf(g);
      let { grid, analysis } = bot(L, G.random(s * 77 + g.season));
      while (G.costOf(L, grid) > g.coins) {
        // not enough coins: leave the last used row empty
        const last = grid.findLastIndex((r) => r.some((x) => x !== null));
        grid = grid.map((r, i) => (i === last ? r.map(() => null) : r));
      }
      g = G.play(g, grid, analysis).state;
      if (!g.over) g = G.take(g, G.offers(g)[0]);
    }
    won += !!g.won;
    score += g.score;
    papers += g.log.length;
    accepted += g.log.filter((x) => x.verdict === "accept").length;
  }
  return {
    player: name,
    careers_finished: won / N,
    papers_accepted: accepted / papers,
    score: score / N,
  };
});
table("careers", career, 3);

if (!QUICK) {
  const L = G.LEVELS[1];
  const h = G.prepare(L, 7);
  const lo = Math.min(...h.F.flat());
  const hi = Math.max(...h.F.flat());
  const COL = ["#f2c14e", "#e4572e", "#76b041", "#4e8fd6", "#b070c4"];
  const field = (title, grid, note) => {
    let s = text(115, 18, title, { size: 13.5, anchor: "middle" });
    h.F.forEach((r, i) =>
      r.forEach((f, j) => {
        const t = (f - lo) / (hi - lo);
        const mix = [0, 1, 2].map((k) =>
          Math.round([222, 205, 178][k] + ([96, 66, 42][k] - [222, 205, 178][k]) * t),
        );
        s += `<rect x="${15 + 40 * j}" y="${30 + 40 * i}" width="38" height="38" rx="3" fill="rgb(${mix.join(",")})"/>`;
        if (grid)
          s +=
            `<circle cx="${34 + 40 * j}" cy="${49 + 40 * i}" r="12" fill="${COL[grid[i][j]]}"/>` +
            text(34 + 40 * j, 53 + 40 * i, G.LETTERS[grid[i][j]], {
              size: 12,
              anchor: "middle",
              fill: "#191919",
            });
      }),
    );
    return {
      svg: s + text(115, 250, note, { size: 11, anchor: "middle", fill: "#5f5f5f" }),
      w: 230,
      h: 260,
    };
  };
  const e = (b) => {
    const { grid, analysis } = b(L, G.random(3));
    return [grid, `error ${G.judge(L, h, grid, analysis, { tests: false }).error.toFixed(2)}`];
  };
  const bars = (() => {
    let s = text(150, 18, "Score of a career", { size: 13.5, anchor: "middle" });
    career.forEach((c, i) => {
      const y = 42 + 48 * i;
      s +=
        text(4, y + 4, c.player, { size: 11.5 }) +
        `<rect x="4" y="${y + 10}" width="${Math.max(2, c.score / 21).toFixed(1)}" height="16" rx="3" fill="${i === 0 ? ORANGE : i === 3 ? BLUE : GREY}"/>` +
        text((10 + Math.max(2, c.score / 21)).toFixed(1), y + 22, Math.round(c.score), {
          size: 11.5,
        });
    });
    return { svg: s, w: 300, h: 260 };
  })();
  save("season", [
    field("What nobody sees", null, "dark soil: fertile"),
    field("Random Rob", ...e(G.randomBot)),
    field("Even Eve", ...e(G.evenBot)),
    bars,
  ]);
}
