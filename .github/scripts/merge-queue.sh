#!/usr/bin/env bash
set -euo pipefail

notice() {
  echo "::notice title=Fila do merge::$1"
}

ci_state() {
  gh api "repos/$REPO/actions/workflows/ci.yml/runs?head_sha=$1" --jq '
    [.workflow_runs[] | select(.conclusion != "action_required")][0]
    | if . == null then "none" elif .status != "completed" then "running" else .conclusion end'
}

commits_behind() {
  gh api "repos/$REPO/compare/main...$1" --jq .behind_by
}

update_with_main() {
  gh api -X POST "repos/$REPO/merges" -f base="$1" -f head=main \
    -f commit_message="Atualiza com a main [dependabot skip]" --jq .sha
}

open_prs=$(gh api "repos/$REPO/pulls?state=open&base=main&per_page=100" --jq '
  map(select(.head.repo.full_name == .base.repo.full_name
    and (.draft | not)
    and ([.labels[].name] | index("segurar") == null)))
  | sort_by(.number)[]
  | "\(.number) \(.head.ref) \(.head.sha)"')

waiting=()
while read -r number branch sha; do
  [ -n "$number" ] || continue
  ci=$(ci_state "$sha")
  behind=$(commits_behind "$sha")

  if [ "$behind" = "0" ] && [ "$ci" = "running" ]; then
    notice "PR #$number já está em dia, com a CI rodando. A fila anda quando ela terminar."
    exit 0
  fi

  if [ "$behind" != "0" ] && [ "$ci" = "success" ]; then
    waiting+=("$number $branch")
  fi
done <<<"$open_prs"

for pr in "${waiting[@]}"; do
  read -r number branch <<<"$pr"
  if update=$(update_with_main "$branch"); then
    if [ -z "$update" ]; then
      notice "PR #$number já foi atualizado por outra execução."
      exit 0
    fi
    gh workflow run ci.yml --repo "$REPO" --ref "$branch"
    notice "PR #$number atualizado com a main; CI disparada."
    exit 0
  fi
  notice "PR #$number não aceitou a main (conflito, ou mexe nos workflows): junte a main na branch à mão."
done

echo "Nenhum PR esperando."
