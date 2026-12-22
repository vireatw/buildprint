Source code of the engine parts used by the CAD viewer (cad.html)
築跡 CAD 圖：看圖引擎的原始碼

Join the parts and unpack:
  cat buildprint-cad-sources.tar.xz.part* | tar xJ
SHA-256 of the joined file: 7264fdb009969674d554e50bc948831cad2e85b6da2ee4f9e607b9e1d2cfabb0

Inside:
  libredwg-web-0.9.11/     LibreDWG and its browser build (GPL-3.0-or-later). Built into libredwg-web.wasm.gz and, with the converter, libredwg-parser-worker.js.gz.
                           Tag v0.9.11 of https://github.com/mlightcad/libredwg-web, with the jsmn submodule filled in. The sample drawings in
                           test/test-data, used only by its own tests, are left out. Build steps: bindings/javascript/README.md
  realdwg-web-1.16.21/     @mlightcad/libredwg-converter 3.16.21 (GPL-3.0), data-model, common, geometry-engine, graphic-interface (MIT).
                           Tag v1.16.21 of https://github.com/mlightcad/realdwg-web
  cad-viewer-1.8.8/        cad-simple-viewer and three-renderer (MIT). Tag v1.8.8 of https://github.com/mlightcad/cad-viewer; the other packages are left out.
  mtext-renderer-0.13.17/  mtext-renderer (MIT). Tag v0.13.17 of https://github.com/mlightcad/mtext-renderer
These are unmodified copies. The viewer's own source is cad.html and cad/src/, and cad/src/build.sh puts everything together.
The remaining small libraries are pinned in cad/src/package-lock.json and listed with their source addresses in cad/LICENSES.txt.
