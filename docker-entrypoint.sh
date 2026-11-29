#!/bin/sh
set -e

echo "[entrypoint] preparing database schema..."
# The standalone runtime has no node_modules/.bin, and no network to let `npx`
# fetch the CLI — so invoke the bundled Prisma CLI by its JS entry directly.
PRISMA="node node_modules/prisma/build/index.js"

# Prefer committed migrations (safe, versioned). If none are committed yet,
# fall back to `db push` so a first launch still creates the schema.
if [ -d prisma/migrations ] && [ -n "$(ls -A prisma/migrations 2>/dev/null | grep -v migration_lock.toml || true)" ]; then
  echo "[entrypoint] applying migrations (migrate deploy)"
  $PRISMA migrate deploy
else
  echo "[entrypoint] no migrations found — syncing schema with db push"
  $PRISMA db push --skip-generate
fi

echo "[entrypoint] seeding baseline settings if empty..."
node scripts/seed-if-empty.mjs || echo "[entrypoint] seed skipped"

echo "[entrypoint] starting app..."
exec "$@"
