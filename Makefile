.PHONY: setup dev lint test db-up db-down

setup:
	npm ci

dev:
	npm run dev

# Die CI ruft nur diese Ziele auf (make setup, make test).
# Mit TEST_DATABASE_URL laufen die Tests zusätzlich gegen Postgres (in der CI immer).
test: lint
	npm test

lint:
	npm run lint

# Lokales Postgres für TEST_DATABASE_URL=postgresql://app:app@localhost:5432/app
db-up:
	docker compose up -d db

db-down:
	docker compose down
