# Results

Written by `python3 -m shadowtwin.experiments --report`.

8 of 31 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| sealed | 3 | 77.06% | 99.66% | 98.99% |
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |
| 4 | 1 | 67.64% | 100.00% | 100.00% |
| 5 | 1 | 64.94% | 100.00% | 100.00% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 99.87% |
| No repair loop (first attempt) | 97.80% |
| No experiments, on 0 paired programs | not run against not run |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 2.5 |
| Input tokens | 42,384 |
| Output tokens | 62,578 |
| Minutes | 8.8 |
| Money | 0 on the free tier |
