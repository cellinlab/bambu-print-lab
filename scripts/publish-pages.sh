#!/bin/sh
# Publish only the browser app. Use a temporary index so the user's checkout stays intact.
set -eu
branch=refs/heads/gh-pages
parent=$(git ls-remote --heads origin "$branch")
if [ -n "$parent" ]; then
  git fetch --quiet origin "$branch"
  parent=$(git rev-parse FETCH_HEAD)
fi

git_dir=$(git rev-parse --absolute-git-dir)
source_commit=$(git rev-parse --short HEAD)
scratch=$(mktemp -d)
trap 'rm -f "$scratch/index" "$scratch/index.lock" && rmdir "$scratch"' EXIT
cd dist
export GIT_DIR="$git_dir" GIT_WORK_TREE="$PWD" GIT_INDEX_FILE="$scratch/index"
git read-tree --empty
touch .nojekyll
git add -f -- .nojekyll index.html mark.svg assets
tree=$(git write-tree)
if [ -n "$parent" ] && [ "$tree" = "$(git rev-parse "$parent^{tree}")" ]; then
  echo "GitHub Pages already has this build."
  exit 0
fi
set --
if [ -n "$parent" ]; then set -- -p "$parent"; fi
commit=$(git commit-tree "$tree" "$@" -m "Publish Print Lab from $source_commit")
git push origin "$commit:$branch"
