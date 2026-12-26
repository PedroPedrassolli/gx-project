#!/usr/bin/env bash
set -euo pipefail

action=$1
label=$2
issue=$(gh issue list --label "$label" --state open --json number --jq '.[0].number // empty')

open_issue() {
  local title=$1 text=$2
  if [ -n "$issue" ]; then
    gh issue comment "$issue" --body "$text"
    return
  fi
  gh label create "$label" --color B60205 --description "Aviso automático" 2> /dev/null || true
  gh issue create --label "$label" --title "$title" --body "$text"
}

close_issue() {
  [ -z "$issue" ] || gh issue close "$issue" --comment "$1"
}

case "$action" in
  abrir) open_issue "$3" "$4" ;;
  fechar) close_issue "$3" ;;
  *)
    echo "Uso: aviso.sh abrir RÓTULO TÍTULO TEXTO, ou aviso.sh fechar RÓTULO TEXTO" >&2
    exit 1
    ;;
esac
