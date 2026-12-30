# Build log

## Wed 30 December 2026

| Step | What happened |
|---|---|
| Setup | Repository, Dev Container, Dockerfile, CI, sealed COBOL program, logo and first web page |
| Runner and prober | The program is run as a black box. One probe run made 52,663 observations |
| Safety and switch-over | Code check for model output, comparer, gradual switch-over with rollback |
| Baseline | Decision trees: 77.1% exact match on 5,000 parcels of the sealed program |
| Agent | Rulebook, rewrite and repair loop, tested with a stand-in model |
| Benchmark | Generator for programs with random rules; baseline scored 62.6% to 74.8% on five |
| Website | Price on both systems, switch-over demo, planted bug |
| Release | Repository made public; site deployed on Render's free plan |
| First agent run | Failed: the model provider returned 503 (overloaded) |
| Fix | Backup models and retries; workflow pulls before it pushes |
| Second agent run | Started. The result is in `artifacts/result.json` if it succeeded |

## Known weaknesses

- The sealed program and the agent were written by the same project, so only the generated programs
  give an independent test.
- The programs are small and stateless: one input line, one answer.
- Half of the test parcels sit on round numbers.
