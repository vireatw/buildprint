#!/bin/sh
# Copyright (C) 2026 綠建築建設股份有限公司. GNU GPL version 3, see cad/LICENSE.
# Rebuilds cad/viewer.js.gz and the engine files. Run in an empty folder outside the repo:  sh /path/to/repo/cad/src/build.sh /path/to/repo
set -e; R="$1"; cp "$R/cad/src/package.json" "$R/cad/src/package-lock.json" .; npm ci --legacy-peer-deps
cp "$R/cad/src/viewer.js" v.js; npx esbuild v.js --bundle --format=esm --minify --outfile=viewer.js --loader:.svg=dataurl
D=node_modules/@mlightcad; gzip -9 -n -c viewer.js > "$R/cad/viewer.js.gz"
gzip -9 -n -c $D/libredwg-converter/dist/libredwg-web.wasm > "$R/cad/libredwg-web.wasm.gz"; gzip -9 -n -c $D/libredwg-converter/dist/libredwg-parser-worker.js > "$R/cad/libredwg-parser-worker.js.gz"; gzip -9 -n -c $D/cad-simple-viewer/dist/mtext-renderer-worker.js > "$R/cad/mtext-renderer-worker.js.gz"
