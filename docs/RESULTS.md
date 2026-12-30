# Results

Written by `python3 -m shadowtwin.experiments --report`.

17 of 111 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| sealed | 5 | 77.06% | 94.69% | 86.29% |
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |
| 4 | 1 | 67.64% | 100.00% | 100.00% |
| 5 | 1 | 64.94% | 100.00% | 100.00% |
| 6 | 1 | 85.10% | 100.00% | 100.00% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 97.58% |
| No repair loop (first attempt) | 91.30% |
| No experiments, on 6 paired programs | 72.25% against 100.00% |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 4.5 |
| Input tokens | 81,675 |
| Output tokens | 62,319 |
| Minutes | 8.5 |
| Money | 0 on the free tier |
