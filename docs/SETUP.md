# Setup

## What you need

- VS Code with the **Dev Containers** extension
- Docker Desktop, running
- Git

## Steps

1. Clone the repository and open the folder in VS Code.
2. Press `F1` and choose **Dev Containers: Reopen in Container**.
3. Wait for the first build. It installs Python, GnuCOBOL and the packages in `requirements.txt`.
4. In the VS Code terminal, run `make test`.

All tests should pass.

## Commands

| Command | What it does |
|---|---|
| `make build` | Compiles the COBOL program into `build/parcel` |
| `make test` | Compiles, then runs the tests |
| `make probe` | Probes the program and saves `data/observations.jsonl` |
| `make web` | Trains the baseline, then starts the website with auto-reload |
| `make benchmark` | Scores the baseline on generated programs |
| `make agent` | Runs the AI agent (needs a key, costs money) |

## Secrets

Copy `.env.example` to `.env` before running the agent. Put the API key only in `.env`,
which Git ignores. Set a spending limit with the provider.
