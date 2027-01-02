#!/usr/bin/env bash
# Whoever changes a page of the manual or of the website's documentation changes its Chinese page too, and a new page brings its own.
# Usage: scripts/check-chinese-pages.sh <base-commit>
#   A change that the Chinese does not need, such as a typo, is named in a commit message:
#     Chinese-Unchanged: src/expense/docs/hr_expense_recording.zh.md (a typo in the English)
set -euo pipefail
base=$(git merge-base "$1" HEAD)
changed=$(git diff --name-only --no-renames "$base" HEAD)
unchanged=$(git log --format=%B "$base..HEAD" | sed -nE 's/^Chinese-Unchanged: ([^ ]+) \(.+\)$/\1/p')

# The Chinese of what the website shows of the README is not here: the site does not build until it was compared (apps/site/scripts/collect.mjs).
fail=0
# $1 is what changed, $2 its Chinese page.
needs() {
  if [ ! -f "$2" ]; then
    echo "::error::$1 has no Chinese page. Write $2."
    fail=1
  elif ! grep -qxF -- "$2" <<<"$changed"$'\n'"$unchanged"; then
    echo "::error::$1 changed, and its Chinese page did not. Change $2 too, or say in a commit message why not: Chinese-Unchanged: $2 (<why>)"
    fail=1
  fi
}
# The manual of the app package would be in src/docs, that of a module is in src/<module>/docs.
while IFS= read -r page; do
  [ ! -f "$page" ] || needs "$page" "${page%.md}.zh.md"
done < <(grep -E '^(src/([^/]+/)?docs|apps/site/content)/.+\.md$' <<<"$changed" | grep -v '\.zh\.md$')

if [ "$fail" -eq 0 ]; then echo "Chinese pages: ok"; fi
exit "$fail"
