# Results

Written by `python3 -m shadowtwin.experiments --report`.

9 of 111 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| sealed | 4 | 77.06% | 93.62% | 86.29% |
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |
| 4 | 1 | 67.64% | 100.00% | 100.00% |
| 5 | 1 | 64.94% | 100.00% | 100.00% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 97.16% |
| No repair loop (first attempt) | 92.38% |
| No experiments, on 0 paired programs | not run against not run |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 3.1 |
| Input tokens | 54,192 |
| Output tokens | 58,408 |
| Minutes | 8.4 |
| Money | 0 on the free tier |
