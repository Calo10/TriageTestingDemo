#!/usr/bin/env bash
# Verifies that internal href targets referenced in HTML pages exist.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

missing=0

for html in *.html; do
  while IFS= read -r href; do
    [[ -z "$href" ]] && continue
    [[ "$href" == http* ]] && continue
    [[ "$href" == mailto:* ]] && continue
    [[ "$href" == \#* ]] && continue

    target="${href%%#*}"

    if [[ ! -e "$target" ]]; then
      echo "Missing target: $target (linked from $html)"
      missing=1
    fi
  done < <(grep -oE 'href="[^"#][^"]*"' "$html" | sed 's/href="//;s/"$//')
done

if [[ "$missing" -ne 0 ]]; then
  exit 1
fi

echo "All internal HTML links resolve to existing files."
