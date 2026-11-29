# gitConsistent

A calm, four-pillar personal operating system spanning **Habitual**, **Mental**, **Physical**, and **Spiritual** life telemetry. Built in the **camelCase** editorial design language (`Matte Carbon` and `Warm Editorial Paper`) with a **Next.js 15 + React 19** frontend and a **Python FastAPI + PostgreSQL 17 (`pgvector`)** backend.

## Repository Structure

- `frontend/`: Next.js 15 App Router client (`Satoshi` + `Instrument Serif` + `Inter` + `JetBrains Mono`, TanStack Query v5, Framer Motion 12, `cmdk`).
- `backend/`: Python 3.12+ FastAPI service (async SQLAlchemy 2.0, PostgreSQL 17 + `pgvector`, Alembic migrations, Groq Llama 3.3 70B + Whisper + optional Gemini fallback).
- `docs/`: [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [ARCHITECTURE.md](docs/ARCHITECTURE.md), and [HEALTH_SYNC_GUIDE.md](docs/HEALTH_SYNC_GUIDE.md).

## Core Capabilities

1. **Habits & 365-Day Heatmap**: Daily and target-day habits, streak telemetry, and a `1px`-gapped contribution graph.
2. **Feel (64-State Circumplex)**: 8x8 affective matrix plotting Pleasantness (`-4..+4`) against Energy (`-4..+4`) across four muted editorial quadrants.
3. **Journal (Written & Voice)**: Multi-entry daily prose with Whisper/Web Speech transcription, automatic sentiment and feeling coordinate extraction, `pgvector` semantic search, and feeling-linked Stoic & Shadow prompts.
4. **Zen Therapeutic Sanctuary**: Streaming SSE dialogue across four stances (*Reflective Listening*, *CBT Reframing*, *Stoic Clarity*, *Somatic Grounding*) with opt-in recall across past journals, feelings, and habits.
5. **Physical Telemetry**: Steps and calories consumed/burned via a personal **Health Connect / Samsung Health / Google Fit** webhook, CSV/JSON batch importer, wearable OAuth adapter, and **1-line AI Meal Parser**.
6. **Stillness & Breathwork**: Hairline geometric breathwork pacer (*Box 4-4-4-4*, *Calm 4-7-8*, *Coherent 5.5s*) paired with Morning Intention and Evening Gratitude rituals.
7. **Weekly & Monthly Cross-Pillar Reviews**: Deterministic correlation engine linking movement, nutrition, breathwork, and habits to shifts in your 64-feeling quadrant distribution.

## Quick Start

```bash
# 1. Start PostgreSQL 17 + pgvector (Podman or Docker)
make db-up

# 2. Set up Python backend & run migrations
cd backend
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --reload --port 8088

# 3. Start Next.js frontend (in a second terminal)
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Press `Ctrl+Alt+T` anywhere to toggle between **Matte Carbon** and **Warm Editorial Paper**, or click **Open studio** -> **Launch demo studio** to explore a pre-populated 60-day multi-pillar workspace immediately.
