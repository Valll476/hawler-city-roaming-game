#!/bin/bash
# tools/check/syntax.sh : checks every game script as an ES module
cd "$(dirname "$0")/../../game/js" || exit 1; T=$(mktemp -d); for f in *.js; do cp "$f" "$T/m.mjs"; node --check "$T/m.mjs" 2>&1 | head -5 | sed "s/^/$f: /"; done; rm -r "$T"; python3 ../../tools/pack.py check; python3 ../../tools/stamp.py check; echo checked
