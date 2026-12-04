# JS equivalent: a Node Dockerfile (FROM node:22-slim; COPY package*.json; RUN npm ci; COPY .; CMD ...)
FROM python:3.12-slim

# Don't write .pyc files; flush logs immediately (so `docker logs` is live)
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

# Copy requirements first so the dependency layer is cached until requirements.txt changes
# (same trick as copying package.json before source).
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Default command; override with e.g.  docker run py-prep python -m performance_matrix.matrix
# Secrets are passed at runtime, never baked in:  docker run -e FINANCE_API_KEY=... py-prep ...
CMD ["python", "-m", "grocery_pipeline.run_pipeline"]
