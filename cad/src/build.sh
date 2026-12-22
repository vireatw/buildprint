#!/bin/sh
# Rebuilds cad/viewer.js.gz and the engine files. Run in an empty folder outside the repo:  sh /path/to/repo/cad/src/build.sh /path/to/repo
set -e; R="$1"; npm init -y >/dev/null
npm i --legacy-peer-deps three@0.186.1 lodash-es@4.17.21 @velipso/polybool @mlightcad/cad-simple-viewer@1.8.8 @mlightcad/data-model@1.16.21 @mlightcad/mtext-parser@1.5.8 @mlightcad/mtext-renderer@0.13.17 @mlightcad/three-renderer@1.8.8 @mlightcad/libredwg-converter@3.16.21 esbuild
cp "$R/cad/src/viewer.js" v.js; npx esbuild v.js --bundle --format=esm --minify --outfile=viewer.js --loader:.svg=dataurl
D=node_modules/@mlightcad; gzip -9 -c viewer.js > "$R/cad/viewer.js.gz"
gzip -9 -c $D/libredwg-converter/dist/libredwg-web.wasm > "$R/cad/libredwg-web.wasm.gz"; gzip -9 -c $D/libredwg-converter/dist/libredwg-parser-worker.js > "$R/cad/libredwg-parser-worker.js.gz"; gzip -9 -c $D/cad-simple-viewer/dist/mtext-renderer-worker.js > "$R/cad/mtext-renderer-worker.js.gz"
