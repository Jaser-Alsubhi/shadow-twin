<p align="center"><img src="web/static/logo.svg" width="140" alt="Shadow Twin logo"></p>
<h1 align="center">Shadow Twin</h1>
<p align="center">AI reverse engineering of legacy systems</p>

**Status: in development.** The black-box runner and the prober work. The rulebook, rewrite and demo are not built yet.

## The problem

Organisations run old programs whose rules nobody fully remembers. Replacing them is risky because
a rewrite that looks right can still behave differently in rare cases.

## The approach

An agent studies a COBOL program only through its inputs and outputs:

1. **Probe** the program and record what comes back.
2. **Explain** the rules it finds in plain English.
3. **Rebuild** them in Python.
4. **Compare** both versions on thousands of inputs.
5. **Switch over** gradually, rolling back if they disagree.

Testing can show that two programs differ. It cannot prove they are identical, so results are
reported as "no differences found in N tests".

## The legacy program

`legacy/parcel.cob` is a small parcel pricing program written for this project, with rules hidden in it.
The agent must never see its source. Neither should you until the rulebook is written.

## Quick start

See [docs/SETUP.md](docs/SETUP.md). In short, open the folder in the provided dev container, then:

```bash
make test   # build the COBOL program and run the tests
make probe  # probe the program and save observations
make web    # start the website on http://localhost:8000
```

## Project layout

| Path | Purpose |
|---|---|
| `legacy/` | The sealed COBOL program |
| `shadowtwin/` | Python code: runner and prober now, the rest later |
| `tests/` | Automated tests |
| `web/` | FastAPI app and landing page |
| `docs/` | Setup, design, plan and evaluation |
| `.devcontainer/` | Ready-made development environment |
| `Dockerfile` | Image used to deploy the website |

## Documentation

- [Setup](docs/SETUP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Plan](docs/PLAN.md)
- [Evaluation](docs/EVALUATION.md)
