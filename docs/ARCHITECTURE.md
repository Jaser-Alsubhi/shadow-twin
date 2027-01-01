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

## The website

| Part | What it does |
|---|---|
| `web/app.py` | The pages in two languages, the live old program, the twin and the switch-over |
| `web/warm.py` | Asks the old program the switch-over questions while the image is built |
| `web/static/rules.calc.js` | Works out rules from a table of inputs and outputs, in the visitor's browser, with no AI |
| `web/static/differ.calc.js` | Compares two systems and names what the wrong rows have in common |
| `web/static/cobol.calc.js` | Reads COBOL and writes each statement as a sentence, with no AI |
| `cli/shadow-twin.js` | The same tools for the terminal, GitHub checks and AI assistants |
| `web/answers.py`, `web/static/ask.calc.js` | The assistant: written answers, found by their words, with no AI |
| `web/static/keep.js` | Work kept in the browser's own database |
| `web/guard.py`, `web/squeeze.py` | Refuses huge requests, and sends smaller pages |

Every number on the site is counted from `artifacts/` when it starts. None is typed.

## Safety

- Visitors send parcel values only, checked against fixed ranges. No page accepts code.
- Tables that visitors paste never leave their browser.
- The server holds no API key. It allows no inline scripts, no frames and nothing from other sites.
- Each visitor has a limit per minute, and a request over 6 MB is refused.
- Each change is checked by CodeQL, pip-audit, Bandit and Gitleaks, and every tool is used in a real browser before it goes live.

## API

`POST /api/price`, `POST /api/probe`, `POST /api/rollout`, `GET /api/status`. The description is at `/openapi.json`.
