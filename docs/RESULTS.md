# Results

Written by `python3 -m shadowtwin.experiments --report`.

14 of 31 planned runs finished.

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
| No experiments, on 4 paired programs | 89.23% against 99.99% |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 3.9 |
| Input tokens | 70,712 |
| Output tokens | 109,561 |
| Minutes | 14.1 |
| Money | 0 on the free tier |
