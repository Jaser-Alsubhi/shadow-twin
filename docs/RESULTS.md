# Results

Written by `python3 -m shadowtwin.experiments --report`.

30 of 111 planned runs finished.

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
| 8 | 1 | 85.12% | 84.11% | 84.11% |
| 9 | 1 | 79.46% | 71.34% | 71.34% |
| 10 | 1 | 85.10% | 84.14% | 84.14% |
| 11 | 1 | 65.22% | 63.84% | 63.84% |
| 12 | 1 | 72.54% | 71.63% | 71.63% |
| 13 | 1 | 77.28% | 76.54% | 76.54% |
| 14 | 1 | 64.92% | 61.52% | 61.52% |
| 15 | 1 | 79.48% | 70.30% | 70.30% |
| 16 | 1 | 77.32% | 76.56% | 76.56% |
| 17 | 1 | 74.74% | 74.15% | 74.15% |
| 18 | 1 | 77.24% | 49.98% | 49.98% |
| 19 | 1 | 64.92% | 63.80% | 63.80% |

## Removing parts

| Setup | Average |
|---|---|
| Full agent | 83.45% |
| No repair loop (first attempt) | 78.38% |
| No experiments, on 6 paired programs | 72.25% against 100.00% |

## Cost per run

| Measure | Average |
|---|---|
| Model calls | 5.1 |
| Input tokens | 83,969 |
| Output tokens | 37,860 |
| Minutes | 5.6 |
| Money | 0 on the free tier |
