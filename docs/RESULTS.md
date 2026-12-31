# Results

Written by `python3 -m shadowtwin.experiments --report`.

13 of 31 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| sealed | 5 | 77.06% | 99.79% | 98.99% |
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |
| 4 | 1 | 67.64% | 100.00% | 100.00% |
| 5 | 1 | 64.94% | 100.00% | 100.00% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 99.89% |
| No repair loop (first attempt) | 97.32% |
| No experiments, on 3 paired programs | 87.11% against 99.99% |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 3.7 |
| Input tokens | 66,943 |
| Output tokens | 105,599 |
| Minutes | 14.1 |
| Money | 0 on the free tier |
