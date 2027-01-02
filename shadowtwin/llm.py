"""One function, complete(prompt), for Gemini, Anthropic or OpenAI."""
import hashlib
import json
import os
import time
from pathlib import Path

import httpx

from shadowtwin.runner import ROOT


def load_env() -> None:
    path = ROOT / ".env"
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.partition("=")
            if sep and not key.strip().startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip('"'))


def request_for(provider: str, key: str, model: str, prompt: str) -> tuple:
    messages = [{"role": "user", "content": prompt}]
    if provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        return url, {"x-goog-api-key": key}, {"contents": [{"parts": [{"text": prompt}]}]}
    if provider == "anthropic":
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
        body = {"model": model, "max_tokens": 8000, "messages": messages}
        return "https://api.anthropic.com/v1/messages", headers, body
    if provider == "openai":
        headers = {"authorization": f"Bearer {key}"}
        body = {"model": model, "messages": messages}
        return "https://api.openai.com/v1/chat/completions", headers, body
    raise SystemExit("LLM_PROVIDER must be gemini, anthropic or openai")


def text_of(provider: str, data: dict) -> str:
    if provider == "gemini":
        candidate = (data.get("candidates") or [{}])[0]
        parts = candidate.get("content", {}).get("parts", [])
        return "".join(p.get("text", "") for p in parts)
    if provider == "anthropic":
        return "".join(b.get("text", "") for b in data["content"])
    return data["choices"][0]["message"]["content"]


used: set[str] = set()
usage = {"calls": 0, "input_tokens": 0, "output_tokens": 0}


def count(provider: str, data: dict) -> None:
    usage["calls"] += 1
    if provider == "gemini":
        meta = data.get("usageMetadata", {})
        usage["input_tokens"] += meta.get("promptTokenCount", 0)
        output = meta.get("candidatesTokenCount", 0) + meta.get("thoughtsTokenCount", 0)
    else:
        meta = data.get("usage", {})
        usage["input_tokens"] += meta.get("input_tokens", meta.get("prompt_tokens", 0))
        output = meta.get("output_tokens", meta.get("completion_tokens", 0))
    usage["output_tokens"] += output


# A run that stops at the daily limit keeps the answers it already had, so the next one starts there.
memo = {"path": None, "saved": {}, "seen": {}, "seconds": 0.0}


def remember(path: Path) -> None:
    saved = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    memo.update(path=path, saved=saved, seen={}, seconds=0.0)


def forget() -> None:
    """Called when the run is finished and written down."""
    if memo["path"]:
        memo["path"].unlink(missing_ok=True)
    memo.update(path=None, saved={}, seen={}, seconds=0.0)


def complete(prompt: str) -> str:
    """The model's answer. While a run is remembered, an answer it already had is not asked for again."""
    if not memo["path"]:
        return call(prompt)
    digest = hashlib.sha256(prompt.encode()).hexdigest()
    memo["seen"][digest] = memo["seen"].get(digest, 0) + 1
    key = f"{digest}-{memo['seen'][digest]}"  # the same question asked twice gets two answers
    if key in memo["saved"]:
        entry = memo["saved"][key]
        for name, value in entry["usage"].items():
            usage[name] += value
        used.update(entry["models"])
        memo["seconds"] += entry["seconds"]
        return entry["text"]
    before, models, start = dict(usage), set(used), time.monotonic()
    used.clear()
    try:
        text = call(prompt)
        memo["saved"][key] = {"text": text, "models": sorted(used), "seconds": time.monotonic() - start,
                              "usage": {name: usage[name] - before[name] for name in usage}}
        memo["path"].parent.mkdir(parents=True, exist_ok=True)
        memo["path"].write_text(json.dumps(memo["saved"]), encoding="utf-8")
    finally:
        used.update(models)
    return text


def call(prompt: str) -> str:
    """LLM_MODEL may list several models, separated by commas, tried in order."""
    load_env()
    provider = os.environ.get("LLM_PROVIDER", "").lower()
    key = os.environ.get("LLM_API_KEY", "")
    models = [m.strip() for m in os.environ.get("LLM_MODEL", "").split(",") if m.strip()]
    if not (provider and key and models):
        raise SystemExit("Set LLM_PROVIDER, LLM_API_KEY and LLM_MODEL in .env (see .env.example)")
    for wait in (20, 60, 120, None):
        for model in models:
            url, headers, body = request_for(provider, key, model, prompt)
            try:
                reply = httpx.post(url, headers=headers, json=body, timeout=600)
            except httpx.TransportError as error:
                print(f"{model}: connection failed ({type(error).__name__})")
                continue
            if reply.status_code == 200:
                count(provider, reply.json())
                text = text_of(provider, reply.json())
                if text:
                    used.add(model)
                    return text
                reason = (reply.json().get("candidates") or [{}])[0].get("finishReason")
                print(f"{model} sent an empty reply (finish reason: {reason})")
                continue
            print(f"{model} returned {reply.status_code}: {reply.text[:200]}")
            if reply.status_code not in (404, 429, 500, 503):
                raise SystemExit("the provider refused the request")
        if wait:
            print(f"trying again in {wait}s")
            time.sleep(wait)
    raise SystemExit("no model answered; run it again later")
