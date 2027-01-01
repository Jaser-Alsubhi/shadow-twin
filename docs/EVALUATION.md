# Evaluation

## Measured

Exact match means the same status and the same price to the halala.

| Target | Baseline | Agent |
|---|---|---|
| Sealed program | 77.1% | see [results](RESULTS.md), 10,000 parcels per run |
| Generated programs 1 to 5, 5,000 parcels each | 62.6% to 74.8% | see [results](RESULTS.md) |

Reproduce with `make baseline` and `make benchmark`.

## How the agent is scored

It gets feedback from 3,000 parcels per round. The final score uses 10,000 other parcels
that the model is never shown.

## Limits

Half of the test parcels sit on round numbers, so these scores are not the share of real traffic
that would match. All programs here are small. A good score does not show that the method works
on large real systems.
