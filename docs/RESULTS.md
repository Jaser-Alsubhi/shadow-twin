# Results

Written by `python3 -m shadowtwin.experiments --report`.

3 of 111 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 99.99% |
| No repair loop (first attempt) | 99.70% |
| No experiments, on 0 paired programs | not run against not run |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 1.7 |
| Input tokens | 20,748 |
| Output tokens | 35,089 |
| Minutes | 4.7 |
| Money | 0 on the free tier |
