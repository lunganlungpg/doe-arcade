// One career: five seasons, three lives, a purse, and Reviewer 2.
import { botErrors } from "./bots.js";
import { judge, LEVELS, mystery, prepare } from "./levels.js";
import { random, shuffled } from "./rng.js";

export const PERKS = {
  map: { name: "Soil map", text: "See a blurred map of the next field." },
  scales: { name: "Better scales", text: "Random error is 20 % smaller, for good." },
  insurance: { name: "Hail net", text: "The next storm does no harm." },
  grant: { name: "Small grant", text: "15 coins more." },
  friend: { name: "Kind editor", text: "One life back." },
  pilot: {
    name: "Pilot plots",
    text: "Three random plots of the next field show their fertility.",
  },
};

export const START = { coins: 40, lives: 3 };

/** A new career. The same seed gives the same fields. */
export const newCareer = (seed) => ({
  seed,
  season: 0,
  ...START,
  score: 0,
  noise: 1,
  next: {},
  log: [],
  over: false,
});

export const levelOf = (g) => LEVELS[g.season];
export const seedFor = (g) => (g.seed * 31 + 1009 * (g.season + 1)) | 0;
export const costOf = (level, grid) =>
  level.lanes
    ? level.cost * grid.filter((r) => r[0] !== null).length
    : grid.flat().filter((x) => x !== null).length;

/**
 * What Reviewer 2 says. `bots` are the errors of the three bots.
 * verdict: 'accept', 'revise' (no life lost, half the points) or 'reject'.
 */
export function review(level, result, bots) {
  const block = bots[1].error;
  const say = [];
  let verdict = "accept";
  const worse = (v) => {
    if (v === "reject" || verdict === "accept") verdict = v;
  };
  if (result.reasons.includes("missing")) {
    say.push("One of the treatments was never harvested. What exactly was compared?");
    worse("reject");
  } else if (result.reasons.includes("confounded")) {
    say.push(
      level.seasons
        ? "Each manure always follows the same one. The effect of a manure and the leftovers of its predecessor cannot be separated."
        : "The treatments are completely mixed up with the blocks. No analysis can take them apart.",
    );
    worse("reject");
  } else {
    if (result.reasons.includes("no error left")) {
      say.push("There is not a single degree of freedom left for the error. How sure are you?");
      worse("reject");
    }
    if (result.reasons.includes("pseudoreplication")) {
      say.push(
        `The water was given to lanes, not to plots. Counting plots as replicates finds an effect in ${Math.round(100 * result.falseAlarms)} % of the trials without any. This is pseudoreplication.`,
      );
      if (result.falseAlarms > 0.1) worse("reject");
    } else if (result.falseAlarms > 0.25) {
      say.push(
        `On this field your test finds effects that do not exist in ${Math.round(100 * result.falseAlarms)} % of the cases. The treatments follow the soil.`,
      );
      worse("reject");
    } else if (result.falseAlarms > 0.12) {
      say.push(
        `False alarms: ${Math.round(100 * result.falseAlarms)} % instead of 5 %. The soil leaks into the comparison.`,
      );
      worse("revise");
    }
    if (result.error > 1.6 * block) {
      say.push("A simple block design would have been far more precise.");
      worse("reject");
    } else if (result.error > 1.2 * block) {
      say.push("I expected the precision of at least a block design.");
      worse("revise");
    }
    if (result.power < 0.4 && verdict !== "reject") {
      say.push(
        `The trial had only a ${Math.round(100 * result.power)} % chance to find the real differences.`,
      );
      worse("revise");
    }
  }
  if (verdict === "accept")
    say.push(
      result.error <= bots[2].error * 1.03
        ? "I looked for a mistake for three weeks. There is none. Annoying."
        : "Solid work. I have only 27 minor comments.",
    );
  return { verdict, say };
}

/** Points: 1000 for the precision of the strongest bot, up to 1200 beyond it. */
export function pointsFor(result, bots, verdict) {
  if (verdict === "reject" || !Number.isFinite(result.error)) return 0;
  const p = Math.min(1200, Math.round((1000 * bots[2].error) / result.error));
  return verdict === "revise" ? Math.round(p / 2) : p;
}

/** Sow, harvest, submit. Returns the new state and the report; the old state is not changed. */
export function play(g, grid, analysis) {
  if (g.over) throw new Error("this career is over");
  const level = levelOf(g);
  const cost = costOf(level, grid);
  if (cost > g.coins) throw new Error("not enough coins");
  const seed = seedFor(g);
  const hidden = prepare(level, seed);
  const options = { noise: g.noise, seed };
  const result = judge(level, hidden, grid, analysis, { ...options, insured: !!g.next.insurance });
  const bots = botErrors(level, hidden, options);
  const { verdict, say } = review(level, result, bots);
  const points = pointsFor(result, bots, verdict);
  const income = { accept: points >= 1000 ? 30 : 26, revise: 18, reject: 12 }[verdict];
  const lives = g.lives - (verdict === "reject");
  const last = g.season === LEVELS.length - 1;
  const next = {
    ...g,
    coins: g.coins - cost + income,
    lives,
    score: g.score + points,
    season: g.season + 1,
    next: {},
    log: [
      ...g.log,
      { level: level.id, verdict, points, error: result.error, bots: bots.map((b) => b.error) },
    ],
    over: lives <= 0 || last,
    won: last && lives > 0,
  };
  return { state: next, report: { hidden, result, bots, verdict, say, points, income, cost } };
}

/**
 * A finished career as a short text for a link: the same fields, and the points to beat. A friend who
 * opens the link gets the same soil, storms and offers.
 */
export const challenge = (g) => `field=${g.seed}.${g.score}`;
export function readChallenge(text) {
  const m = String(text).match(/(?:^|[#&])field=(\d{1,9})(?:\.(\d{1,5}))?$/);
  if (!m) return null;
  const points = +(m[2] ?? 0);
  return points <= 1200 * LEVELS.length ? { seed: +m[1], points } : null;
}

/** A stored career, or null if it does not fit this version of the game. */
export function restore(g) {
  const whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const ok =
    g &&
    whole(g.seed, 0, 1e9) &&
    whole(g.season, 0, LEVELS.length - 1) &&
    whole(g.lives, 1, START.lives) &&
    whole(g.coins, 0, 1000) &&
    whole(g.score, 0, 1200 * LEVELS.length) &&
    g.noise > 0 &&
    Array.isArray(g.log) &&
    g.log.length === g.season &&
    !g.over;
  return ok ? { ...g, next: g.next ?? {} } : null;
}

/** Three helpers to choose from between two seasons. */
export function offers(g) {
  const u = random(seedFor(g) ^ 0x2545f491);
  const pool = Object.keys(PERKS).filter(
    (k) => (k !== "insurance" || levelOf(g)?.hail) && (k !== "friend" || g.lives < START.lives),
  );
  return shuffled(pool, u).slice(0, 3);
}
export function take(g, perk) {
  if (perk === "scales") return { ...g, noise: g.noise * 0.8 };
  if (perk === "grant") return { ...g, coins: g.coins + 15 };
  if (perk === "friend") return { ...g, lives: Math.min(START.lives, g.lives + 1) };
  return { ...g, next: { ...g.next, [perk]: true } };
}

/** The mystery field of a day: one trial, no lives. */
export function playMystery(seed, grid, analysis) {
  const level = mystery(seed);
  const hidden = prepare(level, seed);
  const result = judge(level, hidden, grid, analysis, { seed });
  const bots = botErrors(level, hidden, { seed });
  const { verdict, say } = review(level, result, bots);
  return {
    level,
    report: { hidden, result, bots, verdict, say, points: pointsFor(result, bots, verdict) },
  };
}
