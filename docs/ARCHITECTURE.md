# Architecture

```mermaid
flowchart TD
  L[Legacy COBOL program] <--> R[Runner: black box]
  R <--> P[Prober]
  P --> B[Rulebook in plain English]
  B --> N[Python rewrite]
  N --> C[Comparer]
  R --> C
  C -->|differences| P
  C --> S[Shadow run and switch-over]
```

| Part | Job | State |
|---|---|---|
| Runner | Sends one input to the program and returns its answer | Built |
| Prober | Chooses informative inputs and records results | Built |
| Rulebook | The model states each rule and how sure it is | Built, not yet run with a model |
| Rewrite | The model writes Python, then repairs it from mismatches | Built, not yet run with a model |
| Comparer | Runs both versions and reports differences | Built |
| Switch-over | Sends 1%, 10%, 50%, then 100% of traffic to Python, with rollback | Built |

## Rules that keep the result honest

- The agent gets the compiled program, never the source.
- Some test inputs are held back and used only for the final score.
- Every reported number can be reproduced from a command in this repository.

## Website safety

Visitors send parcel values only, checked against fixed ranges. The site never runs uploaded
code, holds no API key and limits requests per visitor.
