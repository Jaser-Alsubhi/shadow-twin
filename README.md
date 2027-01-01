<p align="center"><img src="web/static/logo.png" alt="Shadow Twin logo" width="140"></p>

# Shadow Twin | AI Reverse Engineering of Legacy Systems

[![CI](https://github.com/Jaser-Alsubhi/shadow-twin/actions/workflows/ci.yml/badge.svg)](https://github.com/Jaser-Alsubhi/shadow-twin/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-FF4F40)
![COBOL](https://img.shields.io/badge/COBOL-GnuCOBOL-FF4F40)

Rebuilding old software from the way it behaves, and checking the rebuild before it takes over.

**Live demo:** https://shadow-twin-jcz4.onrender.com (free hosting, the first load can take a minute)

An old COBOL program prices parcels. The agent never reads its code. It probes the program,
writes down the rules, rewrites them in Python, tests the rewrite against the original,
and only then switches traffic across, rolling back if answers differ.

![The website](docs/website.png)

## Interim results (7 of 31 runs)

| Programs | Runs | AI agent, average | AI agent, worst | Without AI, average |
|---|---|---|---|---|
| 4 generated | 4 | 99.99% | 99.97% | 70.54% |
| The sealed one | 3 | 99.66% | 98.99% | 77.06% |

These will change as the remaining runs finish. Current numbers: [docs/RESULTS.md](docs/RESULTS.md).

## Evidence, not claims

- **Self-attack:** tests just below, on and above every number in the rebuilt code. It found the minimum insurance charge the agent had missed.
- **Go or no go:** money impact, a risk score and a verdict, from `python3 -m shadowtwin.assess`.
- **Not sure:** inputs near known mistakes are flagged.
- **Regression cases:** [artifacts/regression.csv](artifacts/regression.csv).
- **Website:** rules behind each price, audit log, round by round replay, Beat the AI and a [case study](https://shadow-twin-jcz4.onrender.com/case).

## How it works

```mermaid
flowchart LR
  A[Old COBOL program] --> B[Probe] --> C[Rulebook] --> D[Python rewrite] --> E[Compare] --> F[Switch over]
  E -- mismatches --> C
```

## Status

| Part | State |
|---|---|
| Black-box runner and prober | Working, tested |
| AI agent (rulebook, rewrite, repair loop) | First run: 99.97% on 10,000 unseen parcels, 12 of 13 rules ([why that matters](docs/RULE_RECOVERY.md)) |
| Baseline (decision trees, no AI) | Working: 77.1% exact match on 5,000 unseen parcels |
| Gradual switch-over with rollback | Working, tested |
| Website | Live |

The high score hides one missed rule. See [rule recovery](docs/RULE_RECOVERY.md).

## Unseen programs

`make benchmark` generates programs with random rules that nobody wrote by hand.

| Program | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Baseline exact match | 74.7% | 74.8% | 62.6% | 67.6% | 64.9% |

The agent's scores on these programs are added to [results](docs/RESULTS.md) as runs finish.

## Run it

Needs Python 3.12 and GnuCOBOL, or open the folder in the included Dev Container.

```bash
pip install -r requirements.txt
make test        # build, train the baseline, run the tests
make web         # website on http://127.0.0.1:8000
```

## Run the AI agent

Copy `.env.example` to `.env`, fill in your provider, key and model, then:

```bash
make agent
python3 -m shadowtwin.benchmark --agent   # optional, costs more
```

`make agent` writes `artifacts/rulebook.md`, `artifacts/twin.py` and `artifacts/result.json`.
Read `twin.py`, commit all three, and the website switches from the baseline to the agent's twin.
The website itself never needs the key.

## Layout

| Path | What it is |
|---|---|
| `legacy/parcel.cob` | The sealed program |
| `shadowtwin/` | Runner, prober, agent, comparison, switch-over, benchmark |
| `web/` | Website and API |
| `tests/` | Tests |

## Limits

- Matching on tested inputs is not proof that two programs are identical.
- The sealed program and the generated ones are small. Real legacy systems have files,
  databases and state, which this does not handle.
- The code check in `sandbox.py` is a guard rail for reviewed code, not protection against hostile code.

More: [setup](docs/SETUP.md), [architecture](docs/ARCHITECTURE.md), [evaluation](docs/EVALUATION.md), [results](docs/RESULTS.md),
[rule recovery](docs/RULE_RECOVERY.md),
[roadmap](docs/ROADMAP.md), [build log](docs/BUILD_LOG.md), [contributing](docs/CONTRIBUTING.md).
