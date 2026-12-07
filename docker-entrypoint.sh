#!/bin/sh
set -e
# Sitemaps must be complete before any HTTP traffic: Googlebot may crawl immediately after deploy.
echo "[sitemaps] Starting synchronous generation…"
if ! node /app/scripts/generate-sitemaps.js; then
  echo "[sitemaps] FATAL: Sitemap generation failed — refusing to start server."
  exit 1
fi
echo "[sitemaps] Generation complete."
# Agent instruction files: hub allowlist + curated lists, with auto "Last updated".
echo "[llms] Starting synchronous generation…"
if ! node /app/scripts/generate-llms-txt.js; then
  echo "[llms] FATAL: llms.txt generation failed — refusing to start server."
  exit 1
fi
echo "[llms] Generation complete. Starting Next.js…"
exec node server.js
