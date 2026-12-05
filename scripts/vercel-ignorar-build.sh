#!/usr/bin/env bash

if [ "$VERCEL_ENV" != "production" ]; then
  echo "Não é produção: sem deploy (a CI já testa o backend, o container e o front)."
  exit 0
fi

if git diff --quiet HEAD^ HEAD -- backend frontend vercel.json \
  ':!backend/test' ':!frontend/e2e' ':!frontend/src/**/*.test.ts' ':!**/*.md'; then
  echo "Nada do backend, do front ou do vercel.json mudou: sem deploy."
  exit 0
fi

echo "O backend, o front ou o vercel.json mudou: publicando."
exit 1
