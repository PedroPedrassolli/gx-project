#!/usr/bin/env bash
set -euo pipefail

script="$(cd "$(dirname "$0")" && pwd)/merge-queue.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/bin"

cat > "$work/bin/gh" <<'FAKE'
#!/usr/bin/env bash
set -euo pipefail

if [ "$1" = "workflow" ]; then
  echo "ci ${*: -1}" >> "$WORK/calls"
  exit 0
fi

if [ "$2" = "-X" ]; then
  branch=${6#base=}
  echo "main -> $branch" >> "$WORK/calls"
  [ "$branch" != "${CONFLICT:-}" ] || exit 1
  [ "$branch" = "${UP_TO_DATE:-}" ] || echo "novo"
  exit 0
fi

sha=${2##*[=.]}
case "$2" in
  */pulls\?*) data=$(cat "$WORK/prs.json") ;;
  */runs\?*) data=$(jq --arg sha "$sha" '{workflow_runs: [.[] | select(.head.sha == $sha) | .ci[]]}' "$WORK/prs.json") ;;
  */compare/*) data=$(jq --arg sha "$sha" '.[] | select(.head.sha == $sha) | {behind_by: .behind}' "$WORK/prs.json") ;;
  *) exit 1 ;;
esac
jq -r "$4" <<<"$data"
FAKE
chmod +x "$work/bin/gh"

pr() {
  local number=$1 behind=$2 ci=$3 label=${4:-} draft=${5:-false} repo=${6:-dono/repo}
  local runs="[{\"status\":\"completed\",\"conclusion\":\"$ci\"}]"
  [ "$ci" != "running" ] || runs='[{"status":"in_progress","conclusion":null}]'
  [ "$ci" != "none" ] || runs='[]'
  [ "$ci" != "waiting-approval" ] ||
    runs='[{"status":"completed","conclusion":"action_required"},{"status":"in_progress","conclusion":null}]'
  jq -n --argjson number "$number" --argjson behind "$behind" --argjson runs "$runs" \
    --arg label "$label" --argjson draft "$draft" --arg repo "$repo" '{
      number: $number, behind: $behind, ci: $runs, draft: $draft,
      labels: [$label | select(. != "") | {name: .}],
      base: {repo: {full_name: "dono/repo"}},
      head: {ref: "b\($number)", sha: "sha\($number)", repo: {full_name: $repo}}}'
}

check() {
  local name=$1 expected=$2 calls
  : > "$work/calls"
  jq -s . > "$work/prs.json"
  PATH="$work/bin:$PATH" WORK=$work REPO=dono/repo bash "$script" > "$work/output" 2>&1 ||
    echo "saiu com erro" >> "$work/calls"
  calls=$(paste -sd ';' "$work/calls")
  if [ "$calls" = "$expected" ]; then
    echo "ok: $name"
  else
    echo "::error title=Fila do merge::$name: esperava \"$expected\", veio \"$calls\""
    cat "$work/output"
    touch "$work/failed"
  fi
}

check "sem PR aberto, não faz nada" "" < /dev/null

{ pr 9 1 success; pr 7 1 success; } |
  check "atualiza só o mais antigo e roda a CI nele" "main -> b7;ci b7"

{ pr 7 1 success; pr 8 0 running; } |
  check "espera o PR em dia que está com a CI rodando" ""

{ pr 7 1 success; pr 8 0 waiting-approval; } |
  check "não confunde a CI que espera aprovação com a que está rodando" ""

{ pr 7 1 running; pr 8 1 success; } |
  check "CI rodando num PR atrasado não trava a fila" "main -> b8;ci b8"

{ pr 7 1 failure; pr 8 0 failure; pr 9 1 success; } |
  check "pula os PRs com a CI vermelha" "main -> b9;ci b9"

{ pr 7 1 none; pr 8 0 success; } |
  check "não mexe em PR sem CI nem em PR pronto para entrar" ""

{ pr 6 1 success "" false outra/repo; pr 7 1 success segurar; pr 8 1 success "" true; } |
  check "ignora PR de fork, com o rótulo segurar e em rascunho" ""

{ pr 7 1 success; pr 8 1 success; } |
  CONFLICT=b7 check "com conflito, passa para o próximo" "main -> b7;main -> b8;ci b8"

{ pr 7 1 success; pr 8 1 success; } |
  UP_TO_DATE=b7 check "não repete a CI se outra execução já atualizou" "main -> b7"

[ ! -e "$work/failed" ]
