"""One function, complete(prompt), for Gemini, Anthropic or OpenAI."""
import os
import time

import httpx

from shadowtwin.runner import ROOT


def load_env() -> None:
    path = ROOT / ".env"
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.partition("=")
            if sep and not key.strip().startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip('"'))


def complete(prompt: str) -> str:
    load_env()
    provider = os.environ.get("LLM_PROVIDER", "").lower()
    key = os.environ.get("LLM_API_KEY", "")
    model = os.environ.get("LLM_MODEL", "")
    if not (provider and key and model):
        raise SystemExit("Set LLM_PROVIDER, LLM_API_KEY and LLM_MODEL in .env (see .env.example)")
    messages = [{"role": "user", "content": prompt}]
    if provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        headers, body = {"x-goog-api-key": key}, {"contents": [{"parts": [{"text": prompt}]}]}
    elif provider == "anthropic":
        url = "https://api.anthropic.com/v1/messages"
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
        body = {"model": model, "max_tokens": 8000, "messages": messages}
    elif provider == "openai":
        url = "https://api.openai.com/v1/chat/completions"
        headers, body = {"authorization": f"Bearer {key}"}, {"model": model, "messages": messages}
    else:
        raise SystemExit("LLM_PROVIDER must be gemini, anthropic or openai")
    for wait in (20, 60, 120, None):
        reply = httpx.post(url, headers=headers, json=body, timeout=300)
        if reply.status_code not in (429, 500, 503) or wait is None:
            break
        print(f"{provider} is busy ({reply.status_code}), trying again in {wait}s")
        time.sleep(wait)
    if reply.status_code != 200:
        raise SystemExit(f"{provider} returned {reply.status_code}: {reply.text[:400]}")
    data = reply.json()
    if provider == "gemini":
        return "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"])
    if provider == "anthropic":
        return "".join(b.get("text", "") for b in data["content"])
    return data["choices"][0]["message"]["content"]
