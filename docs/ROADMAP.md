# Roadmap

## 1. Prove the core

- [ ] **First agent score:** one successful run, with the rulebook published
- [ ] **Score on unseen programs:** agent against baseline on at least 20 generated programs
- [ ] **Repeat runs:** 5 runs per program, report the average and the worst
- [ ] **Rule recovery:** count how many true rules the rulebook states correctly
- [ ] **Cost and time:** tokens, money and minutes per program
- [ ] **Ablations:** remove the experiments, then the repair loop, and measure the loss

## 2. Make the agent smarter

- [ ] **Agent picks its own probes** instead of a fixed set
- [ ] **Hypothesis tests:** every rule gets inputs designed to break it
- [ ] **Confidence per rule** backed by the number of examples that support it
- [ ] **Model comparison:** at least 3 models on the same programs
- [ ] **Saved runs:** every prompt and reply kept, so a result can be audited

## 3. Make it survive real legacy systems

- [ ] **Any input layout** described in a config file, not hard-coded parcels
- [ ] **Stateful programs:** balances, counters, running totals
- [ ] **File and database input and output**
- [ ] **Programs that call other programs**
- [ ] **A real public COBOL program** that this project did not write
- [ ] **Recorded production-style traffic** replayed instead of random inputs

## 4. Make it safe to switch over

- [ ] **Sandbox the model's code** in a separate process with no network or secrets
- [ ] **Live shadow mode:** a proxy in front of the old program
- [ ] **Mismatch dashboard** grouped by the rule that probably caused it
- [ ] **Human approval** of each rule before traffic moves
- [ ] **Audit report** as a downloadable file

## 5. Product

- [ ] **One command for a new program:** `shadowtwin run your_program`
- [ ] **Website shows the agent's progress** round by round
- [ ] **Rulebook beside failing examples**
- [ ] **Sample programs** in three domains: pricing, payroll, insurance

## 6. Engineering quality

- [ ] **Package** with `pyproject.toml` and pinned versions
- [ ] **Lint, type checks and coverage** in CI
- [ ] **Container build** checked in CI
- [ ] **License** (your choice: MIT if anyone may reuse it)
- [ ] **Repository description, topics and social image**
- [ ] **Releases** with version numbers

## 7. Show it

- [ ] **Learn every part** well enough to explain it without notes
- [ ] **Write-up** of the results, including what failed
- [ ] **90-second demo video**
- [ ] **LinkedIn post** with measured numbers only
- [ ] **Five conversations** with people who maintain legacy systems
