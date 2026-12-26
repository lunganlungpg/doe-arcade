# Methods

## 1. The hidden field

Yields are $y = \mu + \text{block} + \tau_{t} + f + e$, with errors $e \sim N(0, 1)$: the plot standard deviation is the unit everywhere. The fertility $f$ is a slope down the rows, a slope along the columns (each with a random direction), five smooth hills, and in some seasons a random deviation for each row. All of it comes from the seed, so the same career has the same fields.

## 2. The error of a layout

The chosen analysis removes nuisance columns $Z$ (rows, columns, both, or only the mean). With $Q = I - P_Z$ the treatments are estimated by $\hat\tau = A y$, $A = (X^\top Q X)^{+} X^\top Q$. The field is fixed, so the mean squared error of a treatment difference, averaged over all pairs, is exact:

$$\frac{2}{v-1} \Big( \underbrace{\lVert A f \rVert^2}_{\text{what the soil adds}} + \sigma^2 \underbrace{\mathrm{tr}(A A^\top)}_{\text{random error}} \Big) .$$

If $X^\top Q X$ has lost a direction, some treatments cannot be compared and the error is infinite.

## 3. False alarms and power

The F test uses a limit that is found by simulation on an even field for the very layout played (1500 draws). The trial is then repeated 600 times on the real field, without effects (false alarms) and with the hidden effects (power). On a fixed field the first number may also lie below 5 %: a trend inside the blocks makes the error estimate larger.

## 4. The seasons

| Season | Hidden trouble | What is judged |
| --- | --- | --- |
| The hillside | slope of 3.2 along the columns | plots |
| Two slopes | slopes of 3 in both directions | plots |
| The irrigation trap | slope down the lanes, lane deviations of 0.45 | lane means; pairs of neighbouring lanes are blocks if each has one wet and one dry lane |
| Hail season | slope, hills, and a patch of $2 \times 3$ plots is lost | the plots that are left |
| What the last crop left | row deviations of 1.4, and each treatment leaves something for the next season | plots and seasons are removed, and the leftovers are estimated |

In the irrigation season the choice "every plot is a replicate" does not change the estimate. It changes the claim: the test then uses the variation inside the lanes, which is far too small.

In the last season the design ABCD, BCDA, CDAB, DABC gives each treatment always the same predecessor. Direct effect and leftover are then almost inseparable. In a Williams design (ABDC, BCAD, CDBA, DACB) every treatment follows every other one equally often.

## 5. The bots

- *Random Rob*: equal replication, completely random, plain averages.
- *Blocky Bea*: random complete blocks. If the story names a direction, her blocks follow it.
- *Even Eve*: exchanges plots until rows and columns are as even as possible and equal neighbours are rare; analysis with rows and columns. In the last season a Williams design.

The bots know the story but not the field. Their error is the root mean square over 25 of their layouts, on the same field and with the same storm.

## 6. Verdict and points

- **Reject** (one life): a treatment is missing, treatments cannot be separated from blocks, no degree of freedom is left, false alarms above 25 % (above 10 % if plots in lanes were counted as replicates), or an error more than 1.6 times that of Blocky Bea.
- **Major revision** (half the points): false alarms above 12 %, error above 1.2 times that of Blocky Bea, or power below 40 %.
- **Points**: 1000 · (error of Even Eve) / (your error), at most 1200.

These limits are rules of a game, not of science. They were set so that a player who never randomises nearly always loses, a random one survives, and a careful one wins.
