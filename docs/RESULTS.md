# Results

Written by `python3 -m shadowtwin.experiments --report`.

18 of 111 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| sealed | 5 | 77.06% | 94.69% | 86.29% |
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |
| 4 | 1 | 67.64% | 100.00% | 100.00% |
| 5 | 1 | 64.94% | 100.00% | 100.00% |
| 6 | 1 | 85.10% | 100.00% | 100.00% |
| 7 | 1 | 82.02% | 81.51% | 81.51% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 96.24% |
| No repair loop (first attempt) | 87.88% |
| No experiments, on 6 paired programs | 72.25% against 100.00% |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 4.6 |
| Input tokens | 81,906 |
| Output tokens | 59,217 |
| Minutes | 8.1 |
| Money | 0 on the free tier |
