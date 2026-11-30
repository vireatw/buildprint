# 築跡 Buildprint — project guide for Claude Code

Live site: https://buildprint.tw · Repo: `vireatw/buildprint` · Owner: Danny (GitHub `vireatw`)

A construction daily-report app (工地日報) for Taiwanese job sites. Crews and machines are entered per day (整日／上午／下午／晚上), with work items per crew and per machine, photos, notes, 打卡, an annotated site plan, and an isometric 「工地動畫」 that replays each day from the reports. It started as a Claude artifact and moved here in Nov 2026.

## How to talk to Danny
- Reply in **Traditional Chinese (Taiwan)** unless he writes in English. Keep answers short, about one phone screen.
- He is not a programmer and often works from an **iPhone or iPad**. Give tap-by-tap steps for anything outside the code (Firebase console, GitHub settings, Porkbun).
- After every push, tell him what changed and to open `https://buildprint.tw/?v=<new number>` (GitHub Pages caches for about 10 minutes).
- He cares a lot about **alignment and visual polish**. Check spacing, edges and baselines before calling a UI change done.

## Standing rules
- **日報 and 工地動畫 must stay in sync, both ways.** Anything entered in 填日報 (crews, machines, vendors, counts, shifts, each crew's and machine's 工作事項 and zone) must show in the animation; anything added, moved or deleted in the animation's 編輯 mode must be written back to that day's report. Check both directions before pushing.
- Machines count as a 工種 and each machine as one person in the 工種 summary.
- Don't put real people's or companies' data in examples or demo data beyond what is already there.

## Files
| File | What it is |
| --- | --- |
| `index.html` | The whole app: HTML, CSS and vanilla JS in one file, no framework, no build step. Edit it directly. |
| `backend.js` | ES module. Loads Firebase 10.12.2 from gstatic and provides `window.claude.use(name)` for `db`, `user`, `assets`, `downloads`, the API index.html was written against (see below). Also the sign-in screen, invite codes, the 成員與邀請碼 card and 「從舊版匯入」. |
| `sim3d.js` | ES module: the 3D 工地動畫 renderer (three.js). **The only renderer** (since Nov 2026 Danny wants 3D only; there is no switch). It loads as the page opens; the old 2D canvas drawing in `simDraw` stays only as a silent fallback for a device whose WebGL cannot start. index.html keeps the whole simulation (`simBuild`/`simUpdate`) and all taps/drags/labels; `simDraw` hands the state to `SIM.gl.render(st, view)` and then draws only labels, weather and 編輯 marks on the 2D canvas on top. The orthographic camera matches `SP()` exactly, so anything new drawn in 3D must use site coords (three X = x, Z = y, Y = height). |
| `three.module.min.js` | three.js r170 (MIT), loaded only by sim3d.js. |
| `config.js` | Firebase web config (public by design; data is protected by the rules). |
| `firestore.rules` | Security rules. **GitHub does not deploy these**: after changing them, Danny pastes the file into Firebase → Firestore Database → 規則 → 發布. |
| `CNAME` | `buildprint.tw` for GitHub Pages. |
| `concrete.jpg`, `plan-demo.svg` | Header texture; demo plan (only used in preview mode). |
| `favicon.ico`, `favicon-*.png`, `apple-touch-icon.png`, `icon-512*.png`, `logo-icon.png`, `logo-print.png`, `logo-lockup.png`, `manifest.webmanifest` | Logo (since Nov 2026): the word BUILD in white, its letters filling a footprint shape, with 築跡 and BuildPrint underneath, on navy #14212E. The browser-tab icon (`favicon.ico`, `favicon-32.png`, `favicon-192.png`) is the BUILD footprint only; the home-screen icons (`apple-touch-icon.png`, `icon-512.png` with rounded corners, `icon-512-maskable.png` with the artwork inside the safe circle) show the full lockup, as does the loading screen (Danny's choice); the sign-in screen uses `logo-icon.png` (the BUILD footprint alone on navy) beside the words 築跡. `logo-print.png` is the white footprint alone (transparent), used for the walking footprints on the loading screen in backend.js; `logo-lockup.png` is the full logo (BUILD footprint over 築跡 over BuildPrint) in white on transparent, shown on that loading screen. |

## How the data layer works
`index.html` only talks to `window.claude.use('db' | 'user' | 'assets' | 'downloads')`. `window.BP_WEB` (stub in `<head>`, filled by backend.js) is non-null only on the website; `init()` awaits `BP_WEB.ready`, which resolves after sign-in and membership.
- **db**: Firestore-like wrapper: `doc(path).get/set/update/delete/onSnapshot`, `collection(path).orderBy/limit/where/get/onSnapshot`. Snapshots have `exists` (boolean), `data()`, `docs`, `metadata.fromCache`. Listeners use `includeMetadataChanges` and offline persistence.
- **Paths**: `site/info` (main site), `sites/{id}` (other sites), `reports/{YYYY-MM-DD}` and `sites/{id}/reports/{date}`, `punch/{uid}`, `visits/{uid}`, `profiles/{uid}` (`{name}`), `members/{uid}` (`{role:'edit'|'view', code, name, email, at}`), `admins/{uid}`, `joinCodes/{code}` (`{role}`), `settings/codes` (`{edit, view}`), `blobs/{id}` + `blobs/{id}/parts/{000…}`.
- **Weather**: `SITE.loc={name,lat,lon}` (設定 → 基本資料 → 工地地點: 縣市 + 鄉鎮市區 from `TW_TOWNS`, or GPS; also `city`, `town`, `gps`) turns on automatic weather from Open-Meteo (free tier, no key, non-commercial; `wxLoad` in index.html). Past days are saved in `SITE.wxlog[date]={am,pm,mm,hi,lo}` by anyone who can write; today/tomorrow come from the forecast. A 日報's own weather always wins; days without a report use the log (工地動畫, the 下雨天數 card in 歷史紀錄). New reports are pre-filled from it.
- **Building / 圖說** (設定 → 樓層、圖說): `SITE.floors=[{name,base,top,stage?}]` (heights in cm from the elevation drawing) and `SITE.bLen` (building's long side in m) drive the floor-by-floor building in 工地動畫: footprint = the work zones' own outline, notches kept (`zonesOutline` → `footprintGeo`; not their convex hull), replaced by the 完成圖 outline when the layout JSON has `outline` (`outlineGeo` fits it onto the zones and sets metres per grid unit from the drawing, so `SITE.bLen` is then unused; it turns only with the site's own lines — `domAngle` of the beams, else of the zone edges — and keeps every wall at least 0.08 grid units inside the fence), each floor follows the 工程階段 of the same name (`floorStage`/`stageOn`; 進行中 = red steel frame, 完成 = grey frame + deck, clad once a stage named 外牆 is done). Stages keep `since`/`doneOn` dates so past days show the building as it was. Crews in the footprint stand on the active floor. Drawn in `drawBuilding` (2D fallback) and `buildBldg` in sim3d.js (3D). 剖開看 (`SIM.cut`, the layers button on 工地): the chosen floor shows its walls cut at ~1.2 m and room names, from `SITE.layout={id,floors}` — a JSON blob `{floors:{<floor name>:{s:[x1,y1,x2,y2,…] cm, t:[[name,x,y],…]}}}` converted from the 建照圖 DXF (y up; since Nov 2026 the cut view follows the signed 建照 drawings, 第一次變更設計, not the 完成圖; a line counts as a wall only where the signed PDF A2.01–A2.06 plots it as a cut wall or column, line weight ≥0.72 pt), fitted onto the footprint by `layoutFit` (mirror, same area, best-overlap rotation). A floor may also carry `v:[[x1,y1,…],…]`, holes in its slab. Only real walls go in `s`: when converting, an X drawn in a box (挑空, 管道間, 梯井) becomes a `v` hole instead of two walls, and door swings, wheelchair turning circles and other arcs of 50–140 cm radius (rounded stair outlines too) are left out. 外觀: the same layout JSON may carry `facade={xr,yr,open1F,roof:{ridgeX},sides:{yn,yp,xp,xn:[[from,to,z0,z1,type],…]}}` (openings measured off the 建照立面圖 A3.01–A3.03, cm; type 0 glass, 1 louver, 2 open bay such as the parking entrance), `extras:{side:[[from,to,z0,z1,off0,off1,colour],…]}` (piers, canopies, parapets standing off the longest wall of that side) `pv:[[x0,y0,x1,y1],…]` (solar panels from A7.03, cm, laid on the roof slope) and `rods:[[x,y,h],…]` (避雷針 masts from A7.04, h = height above the roof, cm); `facadeFit` gives each footprint wall the elevation it faces and sim3d.js draws the windows, the ground floor and the cross-ridge roof. `SITE.drawings=[{id,name,set,aspect,pdfId?}]` are blobs grouped by set (建照圖／完成圖／立面圖／其他).
- **Foundation and fence** (工地動畫): `SITE.beams` are drawn as traced in the plan editor, but `fenceClamp` pulls any beam that runs along the fence (within its form width or column head plus a small gap) inside, and the beams meeting it follow along their own lines, so 地樑 and column heads never stand on or past the 圍籬. Night light comes from point lights at the site's corners while anyone works after dark (no light towers are drawn).
- **Firestore cannot store nested arrays.** Use arrays of objects (e.g. punch `log: [{k:'in', at}]`).
- **Photos and drawings** are stored in Firestore, base64 in 700 KB parts (free Spark plan, no Firebase Storage). `imgSrc({id})` → `BP_WEB.blobSrc(id)`, which returns a placeholder (`…#bp-<id>`) and swaps the real image into every matching `<img>` once loaded.
- **Roles**: admin (in `admins/`), 可編輯 (`edit`), 只能看 (`view`). `USER.can('data.write')` is true for admin and edit. Everyone, including 只能看, may 打卡 for themselves.
- **Joining**: a new user registers with an invite code; the rules let them create only their own `members/{uid}` with that code's role.

## Testing
No network on Claude's side is guaranteed, so test with a fake Firebase: serve the repo with `python3 -m http.server`, set `window.BP_FB_BASE = '/fakefb/'` before backend.js loads, and provide in-memory `firebase-app.js`, `firebase-auth.js`, `firebase-firestore.js` there. Check on a 390×844 viewport.

## Foundation ↔ floor plans alignment (Nov 2026)
- Every floor of the 平面配置 shares one grid (A=0, axis 1=714 cm; checked against the bubbles of A2.01–A2.06 and S1.01–S1.06).
- `plan.at` in the 平面配置 = two grid points with their place on the plan drawing (0–1). `planFit` puts the building exactly there (`fit.exact`); it is ignored when the drawing's aspect differs or the drawn 地樑 no longer follow `beams`, and the old zone fit takes over.
- `beams` = 地樑 centre lines of the structural drawing (cm). With an exact fit, `beamSnap` moves hand-drawn beams onto them (reach 150 cm) before `fenceClamp`. SITE.beams itself is never rewritten.
- `margin` (cm) = how far outside the outline a line may lie and still belong to a floor (default 60). Site lines (boundary wall, ditches) are removed when the file is built.
- The sim is rebuilt once when the 平面配置 finishes loading (simMount key), so the beams can settle.

## 合作 (same 工作事項 → work together, Nov 2026)
- Tasks of the day whose text is identical (spaces ignored) and that belong to two or more trades/machines form a team (`teams` in simBuild).
- 怪手 + 卡車類 (卡車、土車、砂石車…) with a soil-haul task: `haul` — digger by a soil pile, truck beside it off the soil, digger loads it (`v.loadTo`, `v.earth`, truck `eT` drives the digger's swing in sim3d).
- Other machines of a team draw up 3 units from the one that stays put (truck/pump/mixer); a machine moved by hand that day stays where it was put.
- Crews of a team: `w.mate` (stand round the machine, further out round a digger/crane) or, with no machine, `w.spot` (one spot in the task's zone). Special roles (flagger, pour, carry, pipe, wash, clean, engineers) are left alone.
- Soil piles are solid for parking and truck routes (`soilP` in `dProp`).
- Group drag (編輯): `machGroup(v)` = the haul pair (digger with `loadTo` + `earth` truck) or the movable machines of one team (`v.tm`). The haul pair's place is saved as `SITE.mpos['@haul']` ({from,x,y,a truck; gx,gy,ga digger}) and simBuild uses it before searching; a haul digger ignores its own mpos entry.

## SketchUp 模型 in 工地動畫
- The 平面配置 file may carry `model: {v, src, unit:'cm', parts:[{c,o,k,n,p,i,w}]}`: triangles converted from the owner's SketchUp file, in the same layout cm coordinates (x along A→H, y along 1→7, z = elevation). `p` = base64 Int16 xyz, `i` = base64 Uint16/Uint32 indices (`w` = 2 or 4), `c` colour, `o` opacity, `k` 0 = steel frame / 1 = everything else.
- `bldgState` passes it as `S.mdl` (needs `B.fit`); `sim3d.js buildModel` places it with `B.fit.f` and clips it by height with clipping planes: steel to the top of the floor being built, the rest to the floors done. Drawings are the base (Danny's rule): the converter warps the model onto the drawings' grid lines and floor heights and drops the model's own outer walls, roof and anything outside the drawn outline. The model shows only while floors are being built / before 外牆 is done (steel + floors in place of the drawn frame); once clad, the drawn walls, 立面 windows, roof, 太陽能板 and 避雷針 show as before; 剖開看 is unchanged.
- The model is owner data: it travels only inside the imported 平面配置 file (設定 → 重新匯入), never in this repo. `SITE.noModel=true` turns it off.

## 回填 hit-testing (2026-11-26)
- The excavation is drawn `PIT_D` below ground and a fill's top at `FILL_H - pit`, so `islToggleFill` must not use the ground plane: it hit-tests fills at their drawn height and, for an empty cell, projects the tap onto the pit floor (`simGround(sx, sy + z*SIM.S*0.5)`), then looks a little around it (small cells between close beams). New fills store the cell's middle. Forgetting this is what broke 回填 after the pit was introduced.
- Dug areas with 地樑 on only some sides (the strip by the fence, the corner by the 工務所) are backfilled as "band" fills: `fillCell(st,x,y,true)` clips the zone's `pitPts` by the beams the tap faces; such a fill is stored with `band:1` (old stored points never turn into bands). Each built fill carries `pit` so sim3d draws it at the right depth even when its middle lies outside the pit.

## Site saves and snapshots (2026-11-26)
- `saveSite` writes the whole site document and waits for the server; the snapshot listeners replace `SITES[id]`. While a save is queued or in flight (`siteBusy(id)`), snapshots for that site are ignored: otherwise the acknowledgement of save 1 wiped an edit made before it returned (two quick 回填 taps on 4G: the second vanished).

## 工序 is one-way (2026-11-27, Danny's rule)
- A work item that earlier 日報 finished is never drawn as being done again, unless a task says 打除／敲除. `simBuild` reads every report before the day (`preOf(z)`, `stepOf`) into a per-zone stage: 0 nothing · 1 地樑鋼筋 · 2 地樑模板 · 3 地樑澆置 · 4 拆模 · 5 回填 · 6 一樓地坪邊模 · 7 一樓地坪澆置. Backfilled cells also prove stage 5. Deliveries, cleaning, checks (`P_SKIP`) build nothing.
- Once the 地樑 are stripped, 模板／組立／澆置 in a report belong to the next element (一樓地坪): the beams stay concrete, `z.edge` puts 邊模 only round the building outline (`props` with `edge:true`), and after the pour `z.slab` ('fresh' that day, 'set' after) covers the zone (`st.slabs`), workers stand on it (`pitAt(x,y,true)`).
- Keep extending this chain rather than matching today's words alone.
- 上部結構 follows the same one-way rule from the 日報 (`supState(D)`): per storey 1 鋼構 · 3 Deck／剪力釘 · 4 樓板 poured, plus roof and 外牆. A level in the text (2F、三樓、RF) is the floor at the foot of a storey: 樑／Deck／樓板 there finish the storey below, 柱 stand on it; with no level the work moves to the next storeys in order. `bldgState` takes the further-on of this and the 工程階段 dates. Deck laid but not poured still looks like bare steel (no separate picture yet). The foundation chain ignores anything `P_UPPER`.

## 預算進度、材料進場、巡檢、週報月報、行政表單（XT 模組）
- All in the `/*XT-BEGIN*/ … /*XT-END*/` block at the end of the main IIFE in index.html (`const XT=…`). It wraps `renderToday`, `renderHistory`, `renderSettings`, `foldStatus`, `reportDiff` instead of editing them.
- Data: `SITE.budget=[{id,no,name,unit,qty,price,w,ps,pe}]`, `SITE.forms=[{id,type,date,f}]`; in `reports/<date>`: `prog {itemId: 累計完成數量}`, `mats [{id,name,qty,unit,vendor}]`, `insp [{id,kind,item,res,note}]`.
- Weights: qty×price when any price is set, else the 權重 column, else equal. 預定 % is linear between each item's 預定開始／完成. 實際 % uses the latest 累計 on or before the day.
- 預算表 is imported by pasting from Excel or a CSV file in 設定; items with the same name keep their id (so progress survives a re-import). The owner's real budget must not be committed.
- 週報／月報 and forms are PDF blocks (`XT.blocksPeriod`, `XT.formBlocks`) on the same page builder as 匯出報表. 公共工程版 now fills 預定／實際進度, 工項 and 材料 from this data.
- Do not use short class names that the main CSS already owns (`.pe` is the plan editor overlay).

## 澆置班的分工（管尾／搗築／震動搗實）
- A work item may carry `n` (人數). In simBuild `taskAt` gives that many of the crew to the item; items without `n` share the rest. The stepper shows only on concrete crews' items (`tradeKind==='conc'`).
- With a pump on site the crew is `role:'pour'` with `w.sub`: `hose` (stands at the end hose), `place` (rake, a step behind), `vib` (poker vibrator: in fast, held, out slowly, then moves on). The item text decides the sub-role; items naming none or several roles fall back to an automatic split. 3D: `poseOf` → 'pour' / 'rake' / 'vib'.
- 地坪打底（PC）: a report item matching 打底／PC on a backfilled zone sets `z.pc` ('fresh' that day, 'set' after); `fillsBuild` copies it to each fill and sim3d draws a thin concrete layer on the backfill. It is separate from the 一樓地坪 slab (`z.slab`), and the beams stay visible.\n- A work item may carry `half` ('am'|'pm'|'ng'; none = 整日), picked per item in a crew's card. `taskHalf(t)` also reads （上午）/（下午） typed in the text. simBuild only uses the items of the half being shown; `halfTag(t)` adds the label where items are listed.\n- 搗築 (`sub:'place'`): 3D pose 'spread' (concrete rake: reach to the pile, draw back slowly); every third placer is 'screed' (刮尺 board behind the rakes). 搗築／震動 keep an anchor `w.anc` and only move on when the hose is ~3 units ahead, so they work a patch then walk instead of gliding after the boom.\n