# Results

Written by `python3 -m shadowtwin.experiments --report`.

15 of 111 planned runs finished.

| Program | Runs | Baseline | Agent average | Agent worst |
|---|---|---|---|---|
| sealed | 5 | 77.06% | 94.69% | 86.29% |
| 1 | 1 | 74.74% | 99.97% | 99.97% |
| 2 | 1 | 74.84% | 100.00% | 100.00% |
| 3 | 1 | 62.58% | 100.00% | 100.00% |
| 4 | 1 | 67.64% | 100.00% | 100.00% |
| 5 | 1 | 64.94% | 100.00% | 100.00% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 97.34% |
| No repair loop (first attempt) | 92.03% |
| No experiments, on 5 paired programs | 77.86% against 99.99% |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 4.3 |
| Input tokens | 79,327 |
| Output tokens | 69,004 |
| Minutes | 9.3 |
| Money | 0 on the free tier |
