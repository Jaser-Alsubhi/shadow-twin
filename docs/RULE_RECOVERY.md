# Rule recovery: the sealed program, first successful run

The score was 99.97% on 10,000 unseen parcels. Checking the rulebook against the source by hand
shows that the score overstates what was learned.

| # | True rule | Recovered |
|---|---|---|
| 1 | Reject bad weight, zone or day | Yes |
| 2 | Zone 4, fragile and over 20 kg goes to manual handling | Yes |
| 3 | Base price in four weight bands | Yes |
| 4 | Charge per extra kilo above 10 kg, with 100 g grace | Yes |
| 5 | Multiplier per zone | Yes |
| 6 | Fragile fee: flat under 30 SAR, otherwise a percentage | Yes |
| 7 | Insurance of 1.5% on declared value above 500 SAR | Yes |
| 8 | **Insurance is at least 2 SAR outside zone 1** | **No** |
| 9 | Surcharge on day 5 | Yes |
| 10 | Surcharge on day 6 in zones 3 and 4 | Yes |
| 11 | Member discount, except on day 5 | Yes |
| 12 | Member price cap | Yes |
| 13 | Zone 3 prices round down to a quarter | Yes |

**12 of 13 rules.** The model marked every rule it wrote as "very high" certainty.

## Why the score missed it

The rule only matters for declared values just above 500 SAR, a narrow part of the input range.
In 2,000 parcels aimed at that window, the rewrite was wrong on all 2,000.

A high match rate on sampled inputs is not evidence that the rewrite is safe.
