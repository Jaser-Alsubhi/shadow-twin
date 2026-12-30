# Results

Written by `python3 -m shadowtwin.experiments --report`.

6 of 111 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| sealed | 1 | 77.06% | 100.00% | 100.00% |
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |
| 4 | 1 | 67.64% | 100.00% | 100.00% |
| 5 | 1 | 64.94% | 100.00% | 100.00% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 100.00% |
| No repair loop (first attempt) | 99.50% |
| No experiments, on 0 paired programs | not run against not run |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 1.8 |
| Input tokens | 26,261 |
| Output tokens | 39,694 |
| Minutes | 6.1 |
| Money | 0 on the free tier |
