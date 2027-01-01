FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends gnucobol make && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN make baseline && python -m web.warm
RUN useradd -m app
USER app
CMD ["sh", "-c", "uvicorn web.app:app --host 0.0.0.0 --port ${PORT:-8000}"]
