# GitConsistent Workspace Guidelines

## Monorepo Architecture Boundaries

Keep the repository cleanly separated into three top-level directories:
- `frontend/`: Next.js App Router TypeScript client (`camelCase` design language, TanStack Query, Framer Motion, zero Firebase SDKs).
- `backend/`: Python FastAPI service (`pyproject.toml`, async SQLAlchemy 2.0, PostgreSQL 17 + `pgvector`, Alembic migrations, AI & health sync services).
- `docs/`: Design specification (`DESIGN_SYSTEM.md`), architecture notes, and Health Connect / wearable sync guides.

Do not scatter application source files in the repository root; reserve the root for orchestration files (`compose.yaml`, `.env.example`, `Makefile`, `README.md`, `AGENTS.md`).

## Design Language (`camelCase`: Matte Carbon & Warm Paper)

All frontend UI must adhere strictly to `docs/DESIGN_SYSTEM.md` (and the `camelcase-design-system` skill):
1. **Surfaces & Borders**: Separate panels with `1px solid var(--line)` hairlines and luminance steps (`--bg` -> `--surface` -> `--surface-2`). Maximum border radius is `3px` (`--radius-sm`) or `4px` (`--radius-md`). Never use drop shadows, `backdrop-blur` glassmorphism, or pill containers.
2. **Typography**:
   - `Satoshi` (`500`, `600`, `-0.028em` tracking) for display headings, navigation, and UI controls.
   - `Instrument Serif` Italic (`1.08em`) on **at most one word** per display heading.
   - `Inter` (`400`, `500`) for journal prose, therapeutic chat, and body copy.
   - `JetBrains Mono` (`400`, `500`) for habit streaks, 64-feeling coordinates, step/calorie telemetry, breathwork timers, and dates.
3. **Palette Restraint**: Default to `[data-theme="carbon"]` (`#0b0c0e` / `#efece6`) with `[data-theme="paper"]` (`#f6f5f1` / `#141413`) toggled via `Ctrl+Alt+T` (capture phase). Never introduce purple, violet, or neon gradients. Restrict semantic color to `--accent` (`#c87d55` / `#9e542e`), `--pass` (`#5e9e79` / `#2b754c`), and `--fail` (`#c75d5d` / `#ad3b3b`).
4. **Copy & Microcopy Rules**:
   - Never output em dashes or en dashes in UI copy, headings, labels, or AI system prompt outputs. Use colons, commas, parentheses, or full stops.
   - Label every primary button with an explicit **Verb + Object** pair (`Record habit`, `Log feeling`, `Save entry`, `Begin breathwork`, `Log meal`).
   - Never add artificial urgency chrome (no pulsing live dots, floating corner chat bubbles, or gradient AI badges).
5. **Motion Discipline**: Gate transforms behind `prefers-reduced-motion`. Never put `transition-all` on Framer Motion `layout` elements.
6. **Brand Wordmark & 22% Cropped Footer**:
   - Always typeset the brand name as `gitConsistent` with lowercase `git` in `Instrument Serif` Italic (`.accent-italic`) and capitalized `Consistent` in `Satoshi` Semibold (`600`).
   - Pair `gitConsistent` with the `1px` 4x4 geometric grid mark in navigation headers/rails; render pure typography in the landing page's monumental **22% bottom-cropped breathing footer** (11s coherent GPU breath: `5.5s` inhale / `5.5s` exhale, `22% <-> 19.5%` baseline crop, `0.18 <-> 0.36` opacity, following the `cropped-breathing-footer` skill).
