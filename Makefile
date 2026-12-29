.PHONY: build test web
build:
	mkdir -p build && cobc -x -free -o build/parcel legacy/parcel.cob
test: build
	python3 -m pytest -q
web: build
	python3 -m uvicorn web.app:app --reload
