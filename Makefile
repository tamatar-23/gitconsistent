.PHONY: db-up db-down migrate backend-dev frontend-dev test check-design

CONTAINER_ENGINE := $(shell command -v podman 2>/dev/null || command -v docker 2>/dev/null)

db-up:
	@if $(CONTAINER_ENGINE) ps -a --format '{{.Names}}' | grep -q '^gitconsistent-postgres$$'; then \
		$(CONTAINER_ENGINE) start gitconsistent-postgres; \
	else \
		$(CONTAINER_ENGINE) run -d --name gitconsistent-postgres \
			-e POSTGRES_USER=gitconsistent \
			-e POSTGRES_PASSWORD=gitconsistent_dev \
			-e POSTGRES_DB=gitconsistent \
			-p 5432:5432 \
			-v gitconsistent_pgdata:/var/lib/postgresql/data \
			docker.io/pgvector/pgvector:pg17; \
	fi

db-down:
	@$(CONTAINER_ENGINE) stop gitconsistent-postgres || true

migrate:
	cd backend && .venv/bin/alembic upgrade head

backend-dev:
	cd backend && .venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8088

frontend-dev:
	cd frontend && npm run dev

test:
	cd backend && .venv/bin/pytest -v
	cd frontend && npm run typecheck

check-design:
	@echo "Checking for forbidden em/en dashes, backdrop-blur, and Firebase imports..."
	@! grep -rnIE --exclude-dir=__pycache__ '[—–]' frontend/src backend/app || (echo "Found forbidden dash characters" && exit 1)
	@! grep -rnI --exclude-dir=__pycache__ 'backdrop-blur' frontend/src || (echo "Found forbidden backdrop-blur" && exit 1)
	@! grep -rnI --exclude-dir=__pycache__ 'firebase' frontend/src || (echo "Found forbidden firebase reference" && exit 1)
	@echo "All camelCase design invariants passed."
