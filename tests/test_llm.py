import httpx

from shadowtwin import llm


def test_next_model_is_used_when_one_is_busy(monkeypatch):
    def post(url, **_):
        if "busy" in url:
            return httpx.Response(503, text="high demand")
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "hi"}]}}]})

    monkeypatch.setattr(httpx, "post", post)
    for name, value in (("LLM_PROVIDER", "gemini"), ("LLM_API_KEY", "x"),
                        ("LLM_MODEL", "busy,free")):
        monkeypatch.setenv(name, value)
    assert llm.complete("q") == "hi"
    assert llm.used == {"free"}


def test_empty_reply_moves_on_to_the_next_model(monkeypatch):
    def post(url, **_):
        content = {} if "empty" in url else {"parts": [{"text": "hi"}]}
        return httpx.Response(200, json={"candidates": [{"content": content}]})

    llm.used.clear()
    monkeypatch.setattr(httpx, "post", post)
    for name, value in (("LLM_PROVIDER", "gemini"), ("LLM_API_KEY", "x"),
                        ("LLM_MODEL", "empty,free")):
        monkeypatch.setenv(name, value)
    assert llm.complete("q") == "hi"
    assert llm.used == {"free"}
