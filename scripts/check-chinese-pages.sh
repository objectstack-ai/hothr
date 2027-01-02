#!/usr/bin/env bash
# Whoever changes a page of the manual or of the website's documentation changes its Chinese page too, and a new page brings its own.
# Usage: scripts/check-chinese-pages.sh <base-commit>
#   A change that the Chinese does not need, such as a typo, is named in a commit message:
#     Chinese-Unchanged: src/expense/docs/hr_expense_recording.zh.md (a typo in the English)
set -euo pipefail
base=$(git merge-base "$1" HEAD)
changed=$(git diff --name-only --no-renames "$base" HEAD)
unchanged=$(git log --format=%B "$base..HEAD" | sed -nE 's/^Chinese-Unchanged: ([^ ]+) \(.+\)$/\1/p')

# The text of the section "## $2" of README.md at the commit $1. A ## inside a code block is a comment of the shell.
section() {
  git show "$1:README.md" | awk -v heading="## $2" '/^```/ { code = !code } !code && /^## / { inside = $0 == heading } inside'
}
# What the website shows of the README: the Chinese page in apps/site/content/readme, and a section it stands for (apps/site/scripts/collect.mjs).
# The quotation at the top of the README is not here: the site does not build without its Chinese.
readme='what What it does today
what Not here yet
try Run it
change Check a change'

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
while read -r page heading; do
  now=$(section HEAD "$heading")
  if [ -z "$now" ]; then
    echo "::error::README.md has no section \"$heading\". Correct the list in scripts/check-chinese-pages.sh."
    fail=1
  elif [ "$(section "$base" "$heading")" != "$now" ]; then
    needs "README.md, \"$heading\"," "apps/site/content/readme/$page.zh.md"
  fi
done <<<"$readme"

if [ "$fail" -eq 0 ]; then echo "Chinese pages: ok"; fi
exit "$fail"
