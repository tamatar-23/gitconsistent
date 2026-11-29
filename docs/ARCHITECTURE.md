# gitConsistent Architecture Specification

## 1. Overview

`gitConsistent` is a calm, editorial, four-pillar life operating system spanning **Habitual**, **Mental**, **Physical**, and **Spiritual** telemetry. It pairs a **Next.js 15 + React 19** client (`frontend/`) styled in the **camelCase** (`Matte Carbon` & `Warm Editorial Paper`) design system with an asynchronous **Python 3.12+ FastAPI** service (`backend/`) backed by **PostgreSQL 17 + `pgvector`**.

## 2. Four-Pillar Domain Model

1. **Habitual (`habits`, `habit_logs`)**:
   - Daily and custom target-day habits, streak tracking, archive lifecycle, and 365-day `1px`-gapped contribution heatmaps.
2. **Mental (`feeling_logs`, `journal_entries`, `zen_sessions`, `zen_messages`)**:
   - **Feel (64-State Circumplex)**: Plots affective state across `pleasantness` (`-4..+4`) and `energy` (`-4..+4`), yielding 16 nuanced feelings per quadrant (`high_pleasant`, `high_unpleasant`, `low_pleasant`, `low_unpleasant`).
   - **Journal**: Multi-entry daily Markdown and voice-transcribed entries scored for sentiment valence (`-1..+1`), arousal (`-1..+1`), mapped feelings, Stoic/Shadow reflection prompts, and 384-dimensional `pgvector` semantic embeddings.
   - **Zen**: Streaming SSE therapeutic sanctuary supporting four clinical/philosophical stances (*Reflective Listening*, *CBT Reframing*, *Stoic Clarity*, *Somatic Grounding*) with opt-in `pgvector` journal recall and cross-pillar context.
3. **Physical (`physical_daily`, `meal_logs`)**:
   - Daily `steps`, `step_goal`, `calories_consumed`, `calories_burned`, `calorie_goal`, `active_minutes`, and `sleep_hours`.
   - Powered by a Three-Path Physical Engine: (a) Health Connect / Samsung Health / Google Fit webhook + CSV/JSON importer, (b) Cloud Wearable OAuth adapter, and (c) 1-line AI natural-language meal parser.
4. **Spiritual (`stillness_logs`)**:
   - Geometric hairline breathwork sessions (*Box 4-4-4-4*, *Calm 4-7-8*, *Coherent 5.5s*) plus daily Morning Intention and Evening Gratitude anchors.

## 3. Cross-Pillar Correlation Engine

Rather than letting an LLM invent percentages, `backend/app/services/correlation.py` computes deterministic SQL/Python deltas across date-aligned records before generating Weekly or Monthly reviews:
- Pleasant quadrant share on days meeting step goal vs days below goal.
- Habit completion rate on days opening with a Morning Intention or Breathwork ritual.
- Average energy coordinate (`-4..+4`) across sleep and caloric balance bands.
- Most frequent trigger tags associated with High-Unpleasant vs Low-Pleasant states.
