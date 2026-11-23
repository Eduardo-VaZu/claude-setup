#!/bin/sh
# Runs once, when the database volume is empty: creates <DB_NAME>_test beside the app database,
# so the integration tests never touch the data you work with.
set -e
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -c "CREATE DATABASE \"${POSTGRES_DB}_test\""
