"""A run cut short by the daily limit carries on without asking the same questions again."""
import pytest

from shadowtwin import llm

REPLY = "RULEBOOK:\nguess\n```python\ndef quote(*a):\n    return ('R', 0)\n```"


def test_saved_answers_are_not_asked_for_again(tmp_path, monkeypatch):
    asked = []

    def model(prompt):
        if len(asked) == 2:
            raise SystemExit("no model answered; run it again later")
        asked.append(prompt)
        llm.usage["calls"] += 1
        llm.used.add("m")
        return f"answer {len(asked)}"

    monkeypatch.setattr(llm, "call", model)
    path = tmp_path / "pending" / "run.json"
    llm.remember(path)
    assert [llm.complete("a"), llm.complete("a")] == ["answer 1", "answer 2"]
    with pytest.raises(SystemExit):
        llm.complete("b")

    asked.clear()
    before = llm.usage["calls"]
    llm.remember(path)
    assert [llm.complete("a"), llm.complete("a")] == ["answer 1", "answer 2"]
    assert asked == [] and llm.usage["calls"] == before + 2
    assert llm.complete("b") == "answer 1"
    llm.forget()
    assert not path.exists()


def test_the_agent_asks_the_same_questions_both_times(tmp_path, monkeypatch):
    """Resuming only works if a rerun builds the same prompts."""
    from shadowtwin.agent import run_agent
    from shadowtwin.benchmark import build
    from shadowtwin.prober import Recorder
    from shadowtwin.runner import run

    binary = build(1)
    runs = []
    for _ in range(2):
        prompts = []

        def ask(prompt):
            prompts.append(prompt)
            return REPLY

        try:
            run_agent(Recorder(lambda p: run(p, binary)), ask, rounds=2, seed=1, log=lambda *a: None)
        except SystemExit:
            pass
        runs.append(prompts)
    assert len(runs[0]) == 2 and runs[0] == runs[1]
