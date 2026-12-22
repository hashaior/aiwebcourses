#!/usr/bin/env bash
# Default is the database of `npx supabase start`.
set -euo pipefail
psql "${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}" -X -q -t -f "$(dirname "$0")/rls.test.sql" 2>&1 | sed 's/^.*NOTICE:  //' | grep -v '^ *$'
