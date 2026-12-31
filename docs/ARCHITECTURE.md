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
| Rulebook | The model states each rule and how sure it is | Built |
| Rewrite | The model writes Python, then repairs it from mismatches | Built |
| Comparer | Runs both versions and reports differences | Built |
| Switch-over | Sends 1%, 10%, 50%, then 100% of traffic to Python, with rollback and an audit log | Built |
| Attack | Tests just below, on and above every number in the twin | Built |
| Assessment | Money impact, risk score, verdict, "not sure" regions and regression cases | Built |
| Repair | A critic proposes hard inputs, then the model fixes the twin | Built, runs after the evaluation |

## Rules that keep the result honest

- The agent gets the compiled program, never the source.
- Some test inputs are held back and used only for the final score.
- Every reported number can be reproduced from a command in this repository.

## Website safety

Visitors send parcel values only, checked against fixed ranges. The site never runs uploaded
code, holds no API key and limits requests per visitor.

## API

The running site documents its API at `/docs`.

| Route | Returns |
|---|---|
| `POST /api/price` | Both answers, the rules used and whether the twin is unsure |
| `POST /api/rollout` | Each switch-over stage and the audit log |
| `GET /api/assessment` | Verdict, risk, money impact, failures and runs |
| `GET /regression.csv` | Regression cases with the old program's answers |
