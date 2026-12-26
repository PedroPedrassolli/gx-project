#!/usr/bin/env bash
set -euo pipefail

script="$(cd "$(dirname "$0")" && pwd)/aviso.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/bin"

cat > "$work/bin/gh" <<'FAKE'
#!/usr/bin/env bash
set -euo pipefail
case "$1 $2" in
  "issue list") jq -r "${*: -1}" <<<"$OPEN" ;;
  "label create") exit 1 ;;
  *) echo "$*" >> "$WORK/calls" ;;
esac
FAKE
chmod +x "$work/bin/gh"

check() {
  local name=$1 open=$2 expected=$3 calls
  shift 3
  : > "$work/calls"
  PATH="$work/bin:$PATH" WORK=$work OPEN=$open bash "$script" "$@" > "$work/output" 2>&1 ||
    echo "saiu com erro" >> "$work/calls"
  calls=$(paste -sd ';' "$work/calls")
  if [ "$calls" = "$expected" ]; then
    echo "ok: $name"
  else
    echo "::error title=Aviso::$name: esperava \"$expected\", veio \"$calls\""
    cat "$work/output"
    touch "$work/failed"
  fi
}

check "falha sem issue aberta abre uma" "[]" \
  "issue create --label banco --title Banco falhou --body Veja o log" \
  abrir banco "Banco falhou" "Veja o log"

check "falha com issue aberta comenta nela" '[{"number":7}]' \
  "issue comment 7 --body Veja o log" \
  abrir banco "Banco falhou" "Veja o log"

check "voltou a funcionar, fecha a issue" '[{"number":7}]' \
  "issue close 7 --comment Voltou" \
  fechar banco "Voltou"

check "tudo certo e nenhuma issue, não faz nada" "[]" "" \
  fechar banco "Voltou"

check "ação desconhecida é erro" "[]" "saiu com erro" \
  apagar banco "Voltou"

[ ! -e "$work/failed" ]
