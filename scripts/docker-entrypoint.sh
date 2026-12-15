#!/bin/sh
# OpportunityOS — Copyright 2026 panditbhavik15
# Licensed under the Apache License, Version 2.0

# Container start script: check required env, apply migrations, then serve.

set -e

if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL is not set. Add it to the container environment." >&2
  exit 1
fi

if [ -z "$AUTH_SECRET" ]; then
  echo "AUTH_SECRET is not set. Add it to .env. Generate one with: openssl rand -base64 32" >&2
  exit 1
fi

npx prisma migrate deploy
exec npm run start
