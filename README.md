![doe-arcade](assets/banner.svg)

[![tests](https://github.com/lunganlungpg/doe-arcade/actions/workflows/tests.yml/badge.svg)](https://github.com/lunganlungpg/doe-arcade/actions/workflows/tests.yml)

**Field Season**, a browser game about the design of experiments. You sow varieties on fields whose soil you cannot see. After the harvest the soil shows itself, and you learn whether you compared varieties or patches of land. There is hail, there is an irrigation pipe that waters whole lanes, last year's crop leaves its traces, and at the end of each season waits Reviewer 2.

**[Play it in the browser](https://lunganlungpg.github.io/doe-arcade/)** · [Maths](docs/methods.md)

![A hidden field, two layouts on it, and the scores of whole careers](assets/season.svg)

## How to play

1. Choose a treatment and paint plots, or press *Fill* and shuffle: everything, within rows, or within columns.
2. Tell the analysis what your blocks are.
3. Sow and harvest. The better your comparison, the more points. Bad designs are rejected and cost a life.
4. Between the seasons choose one kind of help: a soil map, better scales, a hail net.

Five seasons make a career. *Mystery field of today* is one field that is the same for everybody on that day: play it, copy your result, compare it with friends. Fingers, mouse and keyboard all work.

## Run it yourself

No dependencies. The game is one HTML file ([docs/index.html](docs/index.html)) that works offline. The rules are a small package:

```bash
git clone https://github.com/lunganlungpg/doe-arcade
cd doe-arcade
npm install && npm test
node examples/run.js      # lets the bots play 240 careers, about 2 minutes
```

```js
import * as game from "./src/index.js";

let career = game.newCareer(2026);
while (!career.over) {
  const { grid, analysis } = game.evenBot(game.levelOf(career), game.random(career.season)); // your strategy here
  const { state, report } = game.play(career, grid, analysis);
  console.log(report.verdict, report.points, report.say[0]);
  career = state.over ? state : game.take(state, game.offers(state)[0]);
}
console.log("score", career.score);
```

## What came out

60 careers for each player. *Error*: error of a treatment difference in the first two seasons, 200 fields each, in plot standard deviations.

| Player | Error, hillside | Error, two slopes | Papers accepted | Careers finished | Score |
| --- | ---: | ---: | ---: | ---: | ---: |
| All of a kind together | 1.80 | 1.79 | 3 % | 7 % | 152 |
| Random Rob | 0.88 | 1.14 | 23 % | 95 % | 2090 |
| Blocky Bea | 0.58 | 0.98 | 67 % | 100 % | 3870 |
| Even Eve | 0.61 | 0.64 | 94 % | 100 % | 4930 |

- **The scoring rewards the right things.** Sowing what is easiest ends nearly every career. Randomisation alone survives. Blocks score nearly twice as much, and balance in both directions wins.
- **Blocks need the right direction.** On the hillside, where the farmer names it, simple blocks are even slightly better than Eve. On two slopes they are only a little better than drawing at random.
- **The irrigation trap is the hardest lesson.** Counting plots as replicates does not change the estimate at all, only the claim. That is why it is so easy to miss.

```mermaid
flowchart LR
  S[Seed] --> F[Hidden field, effects, storm]
  P[Your layout and analysis] --> J[Exact error, false alarms, power]
  F --> J
  B[Three bots] --> C[Comparison]
  J --> C --> R[Reviewer 2] --> G[Points, coins, lives]
```

## Limits

- There is no online leaderboard, because the game has no server. The daily field is the same for everybody, the record is kept in your browser, and the result can be copied as text.
- The first plan was TypeScript. It is plain JavaScript, so that the same files run in the browser, in the tests and in the examples without a build step.
- The rules of Reviewer 2 are simplified. Real ones are less predictable.

## References

- Fisher, R. A. (1935). *The Design of Experiments*. Oliver and Boyd.
- Hurlbert, S. H. (1984). Pseudoreplication and the design of ecological field experiments. *Ecological Monographs* 54, 187–211.
- Williams, E. J. (1949). Experimental designs balanced for the estimation of residual effects of treatments. *Australian Journal of Scientific Research A* 2, 149–168.

MIT licence. To cite, see [CITATION.cff](CITATION.cff).
