.PHONY: build test web probe baseline agent benchmark

build:
	mkdir -p build
	cobc -x -free -o build/parcel legacy/parcel.cob

baseline: build
	python3 -m shadowtwin.baseline

probe: build
	python3 -m shadowtwin.prober

agent: build
	python3 -m shadowtwin.agent

test: baseline
	python3 -m pytest -q --ignore tests/browser

web: baseline
	python3 -m web.warm
	python3 -m uvicorn web.app:app --reload

benchmark: build
	python3 -m shadowtwin.benchmark
