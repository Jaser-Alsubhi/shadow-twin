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
| Runner | Sends one input to the program and returns its answer | To write |
| Prober | Chooses informative inputs and records results | Planned |
| Rulebook | States each rule with the examples that support it | Planned |
| Rewrite | Python version built from the rulebook only | Planned |
| Comparer | Runs both versions and reports differences | Planned |
| Switch-over | Sends 1%, 10%, then 100% of traffic to Python, with rollback | Planned |

## Rules that keep the result honest

- The agent gets the compiled program, never the source.
- Some test inputs are held back and used only for the final score.
- Every reported number can be reproduced from a command in this repository.

## Website safety

Visitors pick a sample and a planted bug from a fixed list. The site never runs uploaded code.
The live demo needs rate limits and a spending cap before it is public.
