# Architecture

Vite + Three.js (r187), plain ES modules, no framework. `npm run dev` → http://localhost:5173.
Everything is procedural: geometry is built in code, prints and labels are drawn on canvases at startup, the big surfaces are generated beforehand (`public/mat/`), and all audio is synthesized with Web Audio. The only photographs are the forest and the ground (Poly Haven). An overview for readers, with block diagrams: `docs/OVERVIEW.md` (`node scripts/diagrams.mjs` draws them).

## World frame and units
- Meters. **+X = forward, +Y = up, +Z = passenger (right) side.** Origin = ground under the rear-axle center.
- **`src/layout.js` is the contract.** Every dimension, zone, opening and compartment position lives there. Build against it, and never hard-code a position that layout.js already defines.
  - `xr(inches)` = x measured forward from the camper's rear inner wall, in inches.
  - Where each number comes from and how sure it is: `docs/MEASURES.md`. Check it there, and in several photos, before moving anything.
  - The ceiling is not flat: ask `ceilingYAt(x, z)` (`K.ceil` inside), and build walls that reach it with `ceilWall()` (`kit.js`). `K.CEIL` is only its highest line.
  - The outside is not flat either: `camper/exterior/contour.js` knows the surface (`bodyHalfWidth`, `frontXAt`, `roofRise`, `skinZ` = how far out the skin reaches, rounded edges included; `roofYAt`, `roofTiltAt` in `shell.js`). The body is one closed mesh: rounded edges and side panels share their corners. `onWall()` puts parts on it.
  - The light border between room and outdoors (`lzShell` in `core/lightzones.js`) follows both. After changing either shape, check that no outer surface counts as indoors, or it turns black (test `roof`).
- Everything that belongs to the rig is parented under `app.root`. Phase 2 physics will move that group, so attach rig objects there, never to `app.scene`.

## Module ownership
| Area | Files | Owns |
|---|---|---|
| Core (shared — don't edit casually) | `src/core/*`, `src/ui/*`, `src/layout.js`, `src/main.js` | renderer, sky/time of day, post, camera modes, picking, HUD, materials/textures, lights API, audio engine, systems sim |
| Truck | `src/truck/**`, `src/audio/diesel.js` | F-350 exterior, interior, wheels, truck lights, engine start + diesel sound, writes `app.vehicleLights` |
| Tie-downs | `src/truck/tiedowns.js` | Torklift receivers and plates, FastGun turnbuckles, and the steel tabs under the camper they hook into (3061, 6070, 0232) |
| Truck's sheet metal | `src/truck/` `dims.js` (sections and character lines), `body-cab.js`, `bedside.js` + `body-bed.js`, `body-front.js` with `fender.js` (the front fender's section, numbers only), `hood.js`, `cowl.js`, `badges.js`, paint and glass in `mats.js` | Surfaces are functions (`shell`, `bedZ`, `glassPoint`, `hoodSkin`); meshes keep a row of points on every crease, and where a crease runs at a slant the mesh is laid out along it, or it breaks up into steps. What faces the ground (turned edges, flanges) is a piece of its own in a dark material: painted, it mirrors the sunlit ground as a golden line. Paint has no flake. The coats' shaders hold bright reflections back at a glancing angle, else thin edges turn into dotted lines; and where the sheet or pane bends away within a pixel they take the mirrored picture blurred by as much as one pixel spans (`lights_physical_fragment` in `core/tricks.js`), else it breaks up into streaks |
| Moulded trim | `src/truck/mould.js` | `mould()`: a skin over an outline with rolled edges, walls and holes. The outline comes first and the surface inside is triangulated from it (Delaunay, denser where it bends), so edges are exact and nothing overlaps; `cove` turns it into a tub. For parts that share a border give both the same line and let the upper one's wall end on the lower one (`skirt`); a flat crossing shows as a row of teeth. `relief()` in `sculpt.js` is the older way: fine for parts that stand alone. `printOn()` in `dash-kit.js` lays a print onto a curved part's own triangles; a flat `labelMesh` dips into it |
| Truck's outer parts | `src/truck/` `front-face.js` (grille, lamps, front bumper, air dam), `rear-bumper.js` (chrome wings, step pockets, plate, hitch), `wheels.js`, `chassis.js` (running boards), `mudflaps.js`, `tow-mirror.js`, `exhaust.js`; tail lamps in `bedside.js` | Traced on photos with a known camera (`docs/photo-cameras.json`). The passenger's tow mirror stands swept back by `rest` (0.49 rad) as in all photos of it; the fold control goes on from there. Clear lenses over amber lamps (cab roof, mirrors) change their base colour with the lamp (`CLEAR` in `lighting.js`), or lit amber turns pink The rear wheels are one deep bowl: `silver(…, bowl)` in `mats.js` mixes in light from where the viewer looks in, because a plain mirror shows only the dark there. A one-sided open sheet that faces the sun throws no shadow (the shadow map holds back faces only): deck and cover of the bumper are two-sided for that reason |
| About page | `about/index.html`, `src/about/**` | `/about/`: `docs/OVERVIEW.md`, `docs/EFFORT.md` and `docs/CORRECTIONS.md` rendered as they were at build time |
| Camper shell + penetrations | `src/camper/exterior/**` | fiberglass shell (outer gelcoat **and** inner wall/ceiling/floor substrate with openings), decals, every window unit (frame, sash, stays, blind + screen cassette), Heki skylight (incl. interior blinds + crank), both roof fans (lid, blades, interior trim), roof AC (shroud + ceiling assembly), entry door + screen door, cab-thru window, all exterior compartments + contents, awnings, jacks, ladder, bumper/steps, exterior lights, speakers, utility fittings, solar/antenna/vents |
| Camper interior | `src/camper/interior/**` | floor coverings, cabinets/drawers, kitchen (sink, faucet, range + glass cover, oven, hood), fridge, dinette + bed conversion, cabover bed, wet bath (toilet, shower, sink, medicine cabinet), TV + arm, radio, monitor panel, thermostat, furnace, water-heater switch, wall controls, all interior lights + switches, ceiling soffits/trim |

## Core APIs (import from `src/core/…`)
- **Materials:** `mat(name)` returns a shared material; `matTiled(name, rx, ry)`; `emissiveMat()`.
  - Never mutate a shared material for per-object state.
  - Need a new look? Create a local material in your own module.
- **Geometry (`geom.js`):** `rbox`, `box`, `boxFromTo`, `extrudeProfile`, `roundedRectShape`, `frameGeometry`, `cylinderBetween`, `tube`, `lathe`, `plane`, `boxProjectUV` (physically-scaled UVs), `mergeGeometries`.
- **Doors, lids and drawers (`clash.js`)** never pass through each other. `kit.js` registers every front with `addFront()`; a wide-open one is pushed back to square, one that finds no room stops and counts as open, a closing one pushes the other shut. A hinged part built outside `kit.js` needs its own `addFront()` call.
- **Animation (`anim.js`):** `new Actuator({duration, ease, apply(t), onArrive})` is a 0..1 driver with `.open() .close() .toggle() .set()`. `Smoother` gives first-order lag; `seg(t,a,b)` handles multi-stage sequences.
- **Interaction (`interact.js`):** `registerInteractable(meshes, {id, label, group, action, state, verb, enabled, extra})`.
  - `enabled()` can return a string reason, which shows as a warning toast. This is how real interlocks surface (e.g. "Raise the glass cover fully first").
  - `activate(id)` triggers a control programmatically; `flash(msg)` shows a toast.
- **Lights (`lights.js`):** `createLight({id, label, group, parent, position, kind: 'point'|'spot'|'none', intensity, distance, lenses, lensColor, lensGlow, clickTargets, register, on})` returns `{set(on), toggle(), on, setDim(d)}`.
  - Lights are created once and switched by intensity, so toggling never triggers a shader recompile.
  - **Real-light budget:** truck ≤ 10, camper exterior ≤ 10, camper interior ≤ 20. Use `kind:'none'` (emissive only) for markers and indicator LEDs.
  - **LED strips (awnings):** one lamp per awning stands for all its strips. Its row in the lamp table (`shaderdata.js`, 3.w = 1) points at the strips' own rows (ends, light per metre, where they face), and `lzStrips()` in `lightzones.js` adds up exactly what a surface gets from them: cloth, walls and ground are lit as by a 3 m strip and the light follows the arms. No extra lamp and no extra kind of shader; while they are off it costs nothing. The `Strips` class in `camper/exterior/awnings.js` keeps the bands and the table in step.
- **Audio (`audio.js`):**
  - `noiseLoop({type, filters, gain, object, zone})` and `toneLoop(...)` return `{setLevel}`.
  - `playSfx('click'|'switch'|'latch'|'thunk'|'drawer'|'igniter'|'whoosh'|'flush'|'beep'|'chime', object, {zone})`.
  - `zone` is `'camper' | 'cab' | 'outside' | 'any'`. Sounds in a zone other than the listener's are muffled.
- **Systems (`systems.js`):** the `sys` state object holds tanks, pump, water heater, battery, propane and thermostat, plus:
  - `requestWater(id, gpm, {hotFrac, drain})` / `stopWater(id)`
  - `addToTank`, `setLoad(id, amps)`, `setPropaneDraw(id, btu)`, `dumpTank`
  - `has12V()`, `has120V()`, `hasPropane()`, `waterTempF()`, `level()`
- **App:**
  - Loop: `app.onUpdate((dt, t) => …)`.
  - Walk collision: `app.addCollider(Box3, {walkable, solid, enabled, object})`. With `object`, the box is in that object's local space and follows it.
  - `app.isNight`, `app.onTimeOfDay(fn)`.
  - Shared state: `app.devices` (device bus) and `app.vehicleLights`.

## Rendering services (installed by `main.js` after the parts are built)
- **Mirrors (`mirrors.js`):** every mesh using `mat('mirror')` gets a planar `Reflector` on its local +Z face, parented to the mesh so it follows doors. Each mirror renders at most once per frame, only within 7 m of the camera. `?nomirror` turns them off.
- **Light zones + interior probes (`lightzones.js`):** zone 0 is outside, 1 the camper interior, 2 the truck cab.
  - Point and spot lights only light fragments in their own zone. This substitutes for point-light shadows.
  - Indoors, IBL (specular and diffuse) comes from a per-zone cube probe with box-projected parallax instead of the outdoor HDR. Probes re-capture one face per frame when lights or time of day change, and every ~4 s for the zone the camera is in.
  - Exposure (`lightzones.js` + `viewmeter.js`): the room's typical baked light sets the base; every few frames a 24×16 copy of the HDR picture is read back asynchronously and corrects it, centre-weighted; by lamplight the brightest eighth of the picture also counts, so that a lit white room behind a dark doorway (the bath) is not burnt out. Indoors dark areas are lifted by up to double like a phone does (`develop` in `ao.js`). Chrome compresses what is bright in its mirror image instead of cutting it off (`lzReflCap`). Outdoors the exposure stays fixed unless the picture is much darker than the surroundings (a doorway filling the view), so nothing jumps at the threshold. `?nometer` disables the picture meter.
  - **Open truck doors:** the bake has them shut. `app.cabDoorways()` (truck/controls.js) lists the open ones; `doorLight` in gi.js lets the light that stands beside the truck fall in through each as a few bright patches. Once a door rests and you stand within 3.5 m, the cab's probe is captured once more, so the black leather mirrors what is outside. Looking in from under 3 m, the exposure opens for the cab (up to three quarters of the way to what it is inside; `cabSide` in lightzones.js) while the woods stay as they are (`lzOutGain`), and the deepest shadows are lifted a little: black trim keeps its form (7874, 5490, 5491).
  - Where a side room is lit much brighter than the cabin the probe saw (bath lamp on), reflections blend to the room's own baked light.
  - `?nolz` disables zones and probes; `?noprobe` keeps zones but skips the probes.
  - Status: `__app.probes.status()`.
- **Walk aids (`app._ensureSafetyFloors`):**
  - a walkable floor at `CAMPER.floorY` under the whole interior, so indoors you can never drop below the camper floor;
  - invisible rails along the folding rear stairs while they're deployed;
  - the cabover platform and mattress are `climb` colliders: walk into the bed edge to climb up (rise up to 1.1 m), walk off the edge to climb down;
  - eye height follows the headroom (kneeling on the mattress), and movement slows to a crawl there;
  - the camper side walls and nose are solid.
  - `addCollider(box, {walkable, solid, climb, enabled, object, name})` returns the collider.
- **Performance:** shadows re-render only when something moves (`tickActuators` returns the moving count); GTAO reuses the main depth buffer; hover picking is throttled; lights that are off skip the BRDF; `detailcull.js` skips sub-pixel meshes; resolution adapts to frame time (`app._governRes`). Touch devices default to `?q=mobile`.
- **Sanitize pass:** right after the RenderPass, NaN → 0 and Inf → 30000, so one bad pixel can't black out the screen through bloom.
- **Photo environment (`photoenv.js`):** HDRI sky and ground plus PBR ground discs (y 0.003 / 0.006). Anything resting on the ground must sit above y 0.006.

- **What you see vs what lights the scene:** the forest is one 8-bit picture over 0…6 (8K on computers, `scripts/tex/dome.mjs`; 2K on phones) plus a `.hi` file with the exact HDR pixels brighter than that. `photoenv.js` joins the two on the graphics chip for the lighting, so the 30 MB HDR is never downloaded. `groundcover.js` holds the dome, the ground shader (duff over stony wheel tracks) and the loose stones and twigs.
- **Downloads (`download.js`, `packed.js`, `scripts/pack.mjs`):** an opening set of about 6 MB (phone; half-size wood, 2K forest, 1K ground, daylight) opens the page; the lamps' bounced light and, on computers, the 8K forest and 2K ground follow and are swapped in. On a quick line the small copies are skipped. The baked light is packed without loss (each number is guessed from its neighbours and only the difference is stored). The build writes `.gz` files next to the originals (`vite.config.js`) and `scripts/serve.py` sends those. The page waits as long as data keeps arriving and opens without the rest only after 25 s of silence. After a bake or `fetch_assets.sh`, `scripts/pack.mjs` runs by itself.
- **Shader programs (`preheat.js`, `scripts/shaders.mjs`, the `ready-programs` plugin in `vite.config.js`):** compiling is half of the loading time, and drivers do it one program after another. After each build `scripts/shaders.mjs DIR` writes down every program (without comments, dead branches and unused functions, `scripts/glsl-shrink.mjs`); the page hands them to the driver in its first second and builds the rig meanwhile. three.js then gets the ready program, found by a fingerprint of its own text; anything not on the list is compiled as usual. What is left of the list is only thrown away 20 s after opening, and one whole picture is drawn behind the loading screen: the first shadows and reflections ask for 18 of the programs a moment after the page has opened, and compiling those again froze an iPhone for 9 s (its own time log, `core/report.js`; tool: count `__readyProgram` calls after `__ready`). While the rig is being built, never more programs are at work than half the processor's cores (all but one once the page only waits for them): Apple's chips compile on the processor itself and report a program as handed over long before it is finished, so everything ran at once and the desktop stood still. `?noheat` turns it off. During the build nothing may ask the driver a question (`getParameter`, reading a canvas back), or it waits for all programs: 2D canvases are therefore kept in ordinary memory.
- **One shader for nearly everything (`core/oneshader.js`):** three writes a program for every combination of features (picture, relief, bumps, gloss, glow …): 114 of the 160 programs were the same text but for a few lines, and 98 % of the compile time. Now every standard material carries all the common features, and those it lacks are switched off by a number (`oneA`, `oneB`). The small specialities of single materials (sealant, gauze, insect screen, brightwork, underbody, paint flake, glass) stand together in `core/tricks.js` and a number picks one. 160 programs became 81. A coat of gloss is the exception: with its second layer possible on every surface the kitchen took 25 ms a frame instead of 20, so coated surfaces are a kind of their own. One pair of picture coordinates crosses the surface, each picture's own is made from it where it is read. The far side of a pane (`twosided.js`, `farSide`) is a number as well. In the light shader itself (`lightzones.js`) sun, moon and lamps go through one loop, so the long calculation stands in the text once: 20 to 37 % less compiling per program. A new speciality goes into `tricks.js`, never into an `onBeforeCompile` of its own. A material that knows its room (outdoor skins of the cab, fan parts under the ceiling) says so with `userData.room`, also a number instead of lines of its own. Names of values that belong to one material must not start with `lz` or `gi`: `fastpath.js` takes those for shared and sends them once. `?noone` turns it off.
- **Building the rig quickly (`geomfast.js`, `far.js`, `fetcher.js`):** what the page works out itself before it opens. All of it gives the same bits as the plain way, which `scripts/geohash.mjs URL_BEFORE URL_AFTER` proves (every object, shape, matrix, material, picture, the forest's and the baked light, the head room; pc and `--kind=phone`, builds with `--minify false`).
  - `geomfast.js` replaces three's methods for moving, copying, merging and measuring shapes by loops over plain numbers, for every shape there is. Import `mergeGeometries`, `mergeVertices`, `toCreasedNormals` and `RoundedBoxGeometry` from there, not from `three/addons`. Its test compares with three itself: run it after an update of three.
  - Pictures that are nothing but sums (leather, carpet, tread, pizza, awning cloth, tail lens …) are recipes in `recipes.js`: numbers in, pixels out, no page and no three. `farSet()` hands out the textures at once and lets other cores paint them (`far.js`, `farworker.js`); `arrived()` waits for all. Never read such a picture while building.
  - Files are fetched and unpacked on another core (`loadworker.js`, `fetcher.js`), the baked light too. On computers pictures come as bitmaps that are upside down already, as the chip wants them; Safari and phones keep the `<img>`. The rig is built while the wood is still on its way: its textures exist from the start and get their pictures later. Without workers the page does all of it itself.
  - The forest's light needs the driver, so it waits for the end of the shader list. The head-room grid fills the time in which the page only waits for programs.
  - While a phone with Apple's chip waits for its shaders, the pictures already go to the chip (`sendEarly` in `warmup.js`, `?tiled=1` tries it elsewhere); where the graphics thread itself compiles, a picture sent then stands in line for seconds. The time log says what came of it (`timing.early`).
  - The looping sounds (`noiseLoop`, `toneLoop`, `bufferLoop` in `audio.js`) are only made when they are first heard; `prepareAudio()` fills the noise buffers 5 s after opening.
  - A surface asked for the same line again and again remembers what depends on that line alone (`at(z)` in `truck/cowl.js`).
  - Long steps give way with `await pause()`: a message to oneself, because a timer of 0 ms comes back only after 4.
  - Where the time goes: `scripts/buildprof.mjs URL_BEFORE URL_AFTER` (stages by the `lap` marks in `main.js`, builds taking turns). On a busy computer only its second column counts, the time the page's own thread has worked.
- **The page's own time log (`core/report.js`, `scripts/serve.py --reports FILE`):** steps, standstills, shader counts and chip name of every visit, one line each, in a file on this computer. No address, nothing about who. A server without `--reports` keeps nothing.
- **Finished shaders (Apple's chips):** Metal finishes a program once more for every kind of picture it is drawn into (number formats, samples per pixel), every way of blending and every layout of the corners, about 80 ms each, at its first use and with everything else standing still. The time log of the owner's MacBook showed 5.5 s of standstill right after opening. So whatever draws the rig draws into a picture like the main one (`flat` in `lightzones.js` for the reflections), the warm-up draws a part of every batch as well, and nothing is left for later. To count them on any computer: a hook on the drawing calls that writes down program, target formats, blending, colour mask and attributes (scripts/pipelines.mjs). 164 before, 99 now; after opening 80 before, 3 now.
- **Leaving the page (`letGoOnLeave` in `slim.js`):** shapes, pictures and the graphics context are released at `pagehide`, also when the browser keeps the page for the Back button (then it loads itself again). Without that the next page was built while the old one still held its memory, 2.1 GB at the peak, and an iPhone closed it.
- **Loading must never look stuck:** the browser draws the loading screen with the same graphics chip that gets the shaders, pictures and shapes. Work for it goes in small parcels (`pace.js`): at most 7 shader programs or 2 parcels of pictures ahead, then the screen has its turn; the build of the rig pauses between its parts (`pause()`). The seconds counter is a CSS animation, which Safari runs outside the page altogether.
- **A phone that dies while loading** (`attempt.js`): how far a visit got is kept in the browser. If the last one stopped in the middle, the next needs less memory (half-size pictures, then a quarter) and says so. On phones every picture leaves the page's memory as soon as the chip has it.
- **Release check:** `scripts/release-check.mjs DIR`, always through `scripts/publish.sh` (see CLAUDE.md). It also looks at every picture handed to the chip: one that is smaller than the room it was given covers only a corner of it (phones had a quarter of the sky lying on the ground, which no comparison of a phone with itself could show). `?noheat&nobatch&nocull&nofast&noone` is the plain way of drawing it compares with. `?bench` measures the visitor's own device and shows a table.
- **Where a picture's time goes:** `node scripts/frameprofile.mjs DIR` splits it into steps and parts of the scene, on the processor and on the graphics chip, at the picture size of the owner's MacBook. `node scripts/aocheck.mjs DIR DIR` compares two builds' corner shadows: grain, look, time. The page's own time log (`core/report.js`) measures the same steps on every visitor's device; `timing.cost.steps` in the server's report file.
- **Invalid pixels** (`scripts/invalid.mjs`, part of the release check): with stove, oven, engine and all lamps on, by day, dusk, night and dawn, and with everything open, the scene is read before any filter from ten places; no pixel may be an invalid number. Where they come from: a root or power of something that should not be below zero but is, because the smoothing of edges reads a value a little past the end of its triangle. So write `max( x, 0.0 )` inside every `pow` and `sqrt`, also where x cannot be negative on paper. Whatever stores or blurs a picture of the scene filters it (`CLEAN` in `core/ao.js`): one flame's tip in the stored reflections turned the whole kitchen black until the page was reloaded.
- **Frame-cost benchmark:** `node scripts/frametime.mjs DIR` measures eight views (milliseconds, draw calls, triangles) and compares them with `docs/bench/frames.json`.
- **Explode (`core/explode.js`) and the inside of the engine (`truck/engine-internals*.js`):** every shape gets an offset per vertex (`exDir`) that the vertex shader adds; one number (`exK`) drives all. A group can go as a whole and move its own insides (`userData.exCarry`), and say that it must be out of the way first (`userData.exFirst`: the hood). The engine is such a group: a hidden stub until Explode opens for the first time, then built in under a second and turned by matrices only. Its numbers (`-motion.js`) are plain arithmetic that `tests/engine.test.mjs` checks; the sources of every dimension, and what is inferred, stand at the top of that file.
- **Load-time benchmark:** `node scripts/loadtime.mjs DIR` measures first visits at five link speeds on phone and computer, and compares them with `docs/bench/load.json` (`--save` keeps new numbers).

- **Evening and night:** outside day time (0.29–0.71) the same forest photo stays, relit in `groundcover.js` (`evening`, `evLight`): its sunshine is flattened to bark, moss and rock, and its sky gaps turn transparent so `eveningsky.js` (twilight palette, clouds, stars) shows through. The same dome sits in `app.envScene`, so reflections and ambient light match what you see. Any `pow()` in the sky needs a clamped base: one NaN pixel there blacks out the whole picture.

## Surfaces (`scripts/tex/gen.mjs` → `public/mat/`, in git)
- Oak, ply, linen, ceiling felt, counter and plank are simulated offline at real scale from the close-up photos and loaded while the rig is built (`loadSurfaces` in `core/textures.js`); phones get half size. Run `node scripts/tex/gen.mjs [name]` after changing one, and keep the tile sizes in `materials.js` in step, then `node scripts/pack.mjs mat` for the phones. Each generator names the photos and the contrast by size of detail it was measured against: compare flat patches of photo and texture at the same scale, in linear light. Fixed panels, face frames, ledges and tops are the charcoal ply (`ply()`), doors and drawer fronts the tan oak (`wood()`), the trim round the bed opening the same oak stained darker (`woodDark()`).
- `wood()` (solid oak: doors, drawer fronts, trim) and `ply()` (the darker face frames, end panels and big walls) come from `kit.js`. `boxGeo()` at its default tile cuts every part from its own board, so neighbouring doors never match. Wide lift-up doors have lying grain.
- The duvet is a cloth simulation (`scripts/cloth/duvet.mjs` → `interior/duvet.data.js`).
- The black shams are plush (`shamPlush` in `core/recipes.js`, `pillow(… plush)` in `interior/soft.js`): the pile's short streaks and the five quilting seams, 10.3 cm apart, are a picture of two panels computed on the device, the cloudy patches lie in the shades of the corners. The loose border takes its picture from the middle of a panel, so no seam runs into it. The seams stay thin lines, never pleats or ribs (user).
- What stands in a kitchen cabinet is drawn only while its door is open (`goodsIn` in `kitchen/cabinets.js`); the cooktop cover's `pose()` also sets the order in which its clear parts are drawn.
- The cooktop grate is one signed-distance outline (`kitchen/grate.js`).

## Baked light (`core/gi.js`, `scripts/gi/`)
- `npm run bake` path-traces the static rig (C tracer, all cores) into three irradiance volumes: outside, camper, cab. Each light source is its own basis ("day", "sky", every lamp's bounced light), stored as L1 spherical harmonics and summed at runtime with the current lamp levels.
- Lamps' direct light, the sun and shadows are still real-time (`core/lampshadows.js`: one picture, a 156° downward tile per ceiling lamp, twice as fine for the four aisle lamps, redrawn only when something moves; not on phones). The tiles hold 1 / distance and its square, blurred to three widths when they are drawn: 1 / distance is straight over anything flat, so the slant of the lit surface can be taken off exactly and a clock 28 mm thick still shades the wall it hangs on (3066). Every tile starts with the nearness of the room's own walls and floor (they are no casters): with "nothing" there the blur mixed objects with something endlessly far away, which made their shadows too small and drew hairlines beside them. Three reads per lamp, no steps and no grain; never go back to rotated or noise-turned samples. The sun's shadow edge is a fixed 3 × 3 tent for the same reason (`shadowmap_pars_fragment` in `lightzones.js`); the bake holds only indirect light and sky.
- Dome lamps (`createLight({ soft: true })`) shine by a lobe: a cone down, a little light level from the bulging rim (it makes the front of the air conditioner as bright as the walls, 5576), almost nothing straight up, no hot spot right beside the lens. Ceiling and shaded walls get their light from the bounced part, which `BOUNCE` in `core/gi.js` raises as a phone does. `LOBE` in `core/lightzones.js` and `lampE()` in `scripts/gi/tracer.c` must use the same numbers.
- The camper's lower body stands in the truck's bed, where the baked light (a sample every 24 cm) is dark. `core/gloss.js` gives its faces the light of the open side at the same height: dimmed while the truck stands there (only a gap under the wing lets light in), all of it when the truck is away or the rig is taken apart.
- Cabinet doors (`userData.bakeOpen`) are left out of the bake, so an opened cabinet is lit by the room. `app.giLift` swaps the light under the table for the light above it once the dinette is a bed.
- A box let into the wall but lit from outside (the outdoor shower) is excepted from the camper's light zone with `lzNicheMin/Max`.
- The strip of basement between wing and bed rail wears a skin (`basementSkin` in `shell.js`) that shows only its outer side. The sink cabinet reaches out under the wing there (`lzWellMin/Max` counts it as indoors): from outside the skin closes its hole, and the cabinet's box is drawn from outside only while one of its fronts is open; the bake sees the box anyway (`userData.bakeShow`). The skin is also 1.75 times as pale as gelcoat, because the grid of the baked light (24 cm) misses most of the light in a slot 8 cm high; taken apart (Explode) it is plain gelcoat.
- The bath box (`ZONES.wetBath`, `lzBathMin/Max`) must reach the moulded front wall: whatever it leaves out mirrors the brown kitchen.
- Rebake after moving walls, windows, or anything large. Stale light shows up as blown-out or dark patches. The bake opens `bath.door`.
- Every probe shoots the same set of rays, so leftover noise varies smoothly instead of staining flat ceilings. Rooms get four times the rays of the outside.
- Indoors the baked colour is partly neutralised (a phone's white balance), and the wet bath's probes are averaged among themselves (`evenOut`).
- `public/gi/` is not in git.

## Windows and reflections (`core/lightzones.js`)
- Panes named in `PANES` grow denser as the exposure opens up for a dim room, so the view outside keeps its detail. Give new window glass one of those names.
- `darkGlass()` in `core/mirrors.js` is black glass with a real, faint reflection (fridge doors). It draws only layer 8: the cabin, its walls and all lamps.
- The bath reflects its own baked light, not the cabin probe. In there, a roughness under 0.1 means chrome.

## Outside compartments (`camper/exterior/hatch*.js`)
- `buildHatch()` makes frame, door, hinge, latches and box; the water heater and the shower bring their own door (`own:`). Louvres in the closed door are not cut through: behind them nothing is drawn.
- **Paint (`hatch-skin.js`):** all doors and frames share one gelcoat material (one draw call) and a small picture of tones. Its shader is the shell's (`core/gloss.js`): a number, the slope of the orange peel, tells the two apart, so doors cost no program of their own. Every thin dark line on a door (the gap round it, the louvres' slots, the pressed edge) is a piece of that picture, so it is averaged when it gets small. Never draw such lines as black shapes: they break into dashes and dots from a few metres. The picture alone is not enough: the shape around a line has to carry a margin of plain paint a few millimetres wide that belongs to the same stretch of the picture (`bandV()`, `pressV()`, in metres from the line), so that the small copies can spread the line over its neighbours. Give a new shape its place in the picture with `toned()`; `satin()` takes the gloss and the orange peel away.
- **Light inside a box (`hatch-light.js`):** `relight()` lights contents through the opening and takes most of the forest's colour out of light and reflections. Plain colours share one palette material.
- The underside of the wings takes its light from the open side (`core/gloss.js`), because the baked light has no sample between wing and bed rail.
- Fittings let into the wall (city water, fresh-water fill) cut only the outer skin (`addCut` with a depth of 1 cm) and use `boxMat()`, or their inside counts as the cabin and turns black.

## Walking (`core/walker.js`)
- `src/core/headspace.js` maps everything drawn in the camper and round the rig: static parts in 4 cm grids (one for the room, one for the ground outside, without what lies behind the walls of the big colliders), moving parts where they are right now, as boxes or, where a box would be mostly air, as cells of their own. The walker keeps the camera 10.5 cm clear of it, so new furniture, doors and trays need no special rules and no colliders of their own.
- Outside, moving parts also stop the walker's body (from 47 cm up; steps are marked `userData.tread` on their group and don't), nobody ducks more than 24 cm by himself, and an open door or a pulled-out tray is walked round. Inside only the head is checked: the aisle is too narrow for more.
- The places of the cabinets' fronts (`addFront`) stay closed to the head when they are open: you look in from in front.
- `walk.fresh` (set by `setMode`): wherever the walker is put, he is moved out of what stands there in the first step.
- The camera's near plane follows the width of the picture (`_applyFov`), so that its corners are never further away than the head is kept clear.
- Pure physics, no three.js: `stepWalker(state, mx, mz, world, dt, jump)`, sub-stepped to 5 cm. Floors are solid from below, pushes that do not end free are refused, and feet never go below `world.floorAt` in the cabin.

## Device bus — cross-module wiring (`app.devices[id]`)
Publish these from the owning module; call them with optional chaining (`app.devices['fan.main']?.toggle()`).

| id | Owner | API |
|---|---|---|
| `fan.main`, `fan.bath` | exterior | `toggle()`, `setSpeed(0..3)`, `setLid(open)`, `state()` |
| `awning.side`, `awning.rear` | exterior | `extend()`, `retract()`, `stop()`, `toggle()`, `state()` |
| `jacks` | exterior | `extendAll()`, `retractAll()`, `stop()`, `state()` |
| `door.entry` | exterior | `isOpen()` |
| `truck` | truck | `start()`, `stop()`, `isRunning()`, `rpm()` |
| `tv`, `radio` | interior | `power(on)`, `isOn()` |

**Light ids crossing modules**, controlled with `getLight(id)` from `lights.js`:
- `ext.porch.rear`, `ext.porch.side`, `ext.awningLed.side`, `ext.awningLed.rear` are owned by the exterior builder. Their wall switches by the door are owned by the interior builder.
- `ext.markers` is owned by the exterior builder: one fixture driving every camper clearance/marker lens. The truck's headlight switch turns it on together with the truck's running lights.

**Systems coupling (no direct calls needed):**
- The interior thermostat sets `sys.thermostat`. The roof AC (exterior) reacts to `sys.acRunning`; the furnace (interior) reacts to `sys.furnaceRunning`.
- The interior water-heater switches set `sys.waterHeater.gas/electric`. The exterior water-heater face shows the burner using `sys.waterHeater.burning`.
- The interior pump switch sets `sys.pumpOn`. The pump in the plumbing bay (exterior) chatters while `sys.pumpRunning` is true.
- The exterior modules own these state changes:

  | Fitting | Sets |
  |---|---|
  | generator | `sys.generatorRunning` |
  | shore plug | `sys.shorePower` |
  | propane valves | `sys.propane.valveA/B` |
  | dump valves | `dumpTank` |
  | battery disconnect (inside, by the door) | `sys.batteryDisconnect` |

## HUD groups
`Truck`, `Truck Lights`, `Entry`, `Kitchen`, `Dinette`, `Bed`, `Bath`, `Windows`, `Climate`, `Water`, `Power`, `Lights`, `Media`, `Roof`, `Awnings`, `Compartments`, `Exterior`, `Jacks`.

## Verification
`node scripts/shot.mjs <spec>… [--out=shots/x --w --h --qs="only=truck&noao"]` starts Vite and headless Chrome and saves PNGs.
- **Spec:** `view[:timeOfDay[:id+id]]`, or `cam=x,y,z@tx,ty,tz[:time[:ids]]`.
- **Output:** saved PNGs plus any console errors.

Compare renders against the photos in `_assets/`. See `docs/FEATURE_MAP.md`.

`node scripts/touch.mjs dump FILE` writes the finished rig with all its movements into a file; the searches then run on that file in node, without a browser: `float` (what hangs on nothing), `clash` (moving parts that stand in what they do not move with), `deep` (parts deep inside others, most visible first; most of these are joints made that way on purpose), `look FILE OUT.jpg NAME,NAME` makes pictures of what floats from where a visitor sees it best.

### Tests (`npm test`, headless Chrome on the real GPU)
| Test | Guards against |
|---|---|
| `walker`, `walk-rig` | falling through floors, getting stuck, walking through walls (unit tests + fuzzed walks on the real rig) |
| `openings-out`, `openings-push`, `openings-in` | the head getting into anything: everything that opens (listed from the running rig) is opened and walked into from all sides, standing, crouching, running, at 60 and 5 pictures a second; doors that open on somebody; minutes of wandering with everything open. Judged by the drawn triangles, not by `headspace.js` |
| `picking` | visible controls that cannot be clicked, open or closed |
| `black-frames` | black flashes while moving, resizing or changing quality |
| `exposure` | a dark step when walking in through the door |
| `swing` | doors, lids and drawers going through walls, furniture or each other (every neighbouring pair is opened in both orders); a front or lid set into its cabinet instead of lying on it; an opening that reaches past the edge of its door |
| `engine` | the engine Explode shows: stroke, rod length, firing order, valves clear of the pistons, gears in mesh; nothing built or drawn while Explode is shut, no new shader when it opens, no trace after it closes |
| `intrusions` | outside parts poking into the cabin and the reverse; the cabin's own ceiling and walls coming out through the skin: from outside they are not drawn, but their shadow stands on it as a dark slit |
| `roof` | parts on the roof that hover over it or sink into it: a part set on a slope or near the edge must be bent to it (`lieOnRoof` in `camper/exterior/roof-bed.js`); outer skin that counts as indoors |
| `shell` | folds, creases and notches in the camper's outer skin, open seams in it, directions that jump between neighbouring corners (no browser). Real edges (the roof's step, the rear wall's) stand in a list with the photos that show them |
| `joints` | open slots between boards along the aisle, and strips that end above the floor (`JOINTS=all` lists every hole); the TV off its arm, or air in one of the arm's joints |
| `stays` | gas struts and stays (list in `src/core/stays.js`): each end within 2 mm of the part it is fastened to over the whole movement, no stretching, nothing passed through |
| `windshield-edge` | zigzags and jumps in the line that headliner, pillar trims and the glass's black border share along the windshield; anything of the cab that comes through the pane's inner face (`behindPane`, `PANE`), the mirror's foot not touching it, the Ford oval cut off (builds the cab in plain node with `tests/fake-page.mjs`, no browser, 4 s) |
| `doorseams` | the truck's door panels: parts that come through each other at a flat angle, places one can look through, surfaces bent more sharply than their triangles, bare paint where the tan panel belongs (no browser, 15 s; `DOORS=all` prints every number and place) |
| `labels` | lettering in the cab that is cut off at the edge of its picture or lies under the part it is printed on |
| `evening` | an hour of the day that blacks out the light (NaN in the sky) |
| `lamps` | lamp shadows blocked by the shell, missing tiles, GL errors |
| `awning` | awning arms coming through the cloth, awnings touching the wall, ladder, door or lamps, a gap between cloth and roll (40 steps from in to out) |
| `clearance` | truck and camper standing in each other anywhere, by their real triangles (allowed: the tie-downs' tabs screwed to the wings); a gap behind the bed that is too small, too wide or uneven; a hole or something shiny in the recess behind the bumper |
| `touch` | parts that float: every connected piece of every mesh must hang on the shell, the truck or the ground through pieces that touch (1 mm), at rest and with each of the 129 movements at its other end. What may hang free, and why, and what is still open stands in `scripts/touch/allowed.mjs` |

## Performance rules
**The owner wants speed with the same picture.** Every shortcut must be lossless: `node scripts/lossless.mjs [out-dir]` draws ten views with each shortcut on and off and compares them pixel by pixel. Run it after touching any of these:
- `fastpath.js`: values shared by all materials (lamps, zones, baked light) go to each shader once per render instead of once per material; positions are worked out once per frame. Lists of numbers are compared with their last content once per picture and sent to a shader only when they differ from what it has (that was a third of all driver calls). `?nofast` turns it off.
- `batch.js`: opaque parts whose materials need the same shader (about 1,500 of them, in some 60 groups) are drawn in one go each. Every part keeps its mesh, place, material, culling and clickability; its place, colour, roughness and glow go through a small table (a float texture), so the values are the same as when drawn alone. A part whose material or shape is replaced later leaves its batch by itself. Not batched: transparent things, materials with their own shader unless `SAFE` lists it, meshes with `userData.noBatch`, instanced meshes. `app.batch.on = false` or `?nobatch` draws everything alone. Draws per frame: outside 1,023 → 474, kitchen 834 → 252, bed 768 → 292. A material with a shader of its own only takes part if its cache key is in the list `SAFE`: rename the key, and rename it there
- `patches.js` (with `patchsplit.js`, which runs in a worker, `patchworker.js`): every opaque shape of 2,500 triangles or more, in a batch or alone, is sorted into patches of up to 1,600 neighbouring triangles that face about the same way. For each picture only the patches are sent that lie in it, face the camera and could be seen through the openings. The order of the triangles changes on the graphics chip only; the page keeps the old one for the mouse. Sorted about 5 s after opening (`app.batch.sorted`), `?nopatch` or `app.batch.fine = false` turns it off. Mirrored parts of a batch: their axis is turned round.
- `flatwalk.js`: three.js no longer walks the tree for each picture. Of 4,500 objects, those that can be painted stand in flat arrays (ball, room, layer); for the length of three's walk the scene has only the visible ones for children. `seenswitch.js` must be the first import of the page: it makes `visible` announce its changes. While nothing is touched and no actuator runs, objects that never moved are looked at in every fourth frame. `?noflat` or `app.flat.on = false` turns it off.
- Pointing (`Picker` in `interact.js`): `flatwalk.js` lists what the ray could meet, nearest and smallest first, and stops at the first solid hit; `raychunks.js` puts boxes round every 192 triangles of large shapes, for every raycast on the page (it has to be imported before the rig is built).
- Buffers (`thinBuffers` in `app.js`): only the scene is drawn with several samples per pixel and a depth, always into `composer.renderTarget1`; the steps after it go to and fro between two plain buffers. `ao.js` copies the depth into a plain picture first: its 24 lookups per pixel are more than twice as quick from there.
- Mirrors (`mirrors.js`) only draw what falls into their own part of the screen (scissor; `flatwalk.js` narrows the frustum to it). The truck's own mirrors reflect whenever you are not in the camper; mirrors in the camper only when no wall or shut door is in between. A mirror that is not drawn is a dark surface, never an older picture.
- Not drawn at all: anything transparent at opacity 0; everything of an outside compartment that only shows with its door open: groups named `hatchBox.*` with `userData.hatch` (its door) hold the box, the jamb behind the door and the door's back. What shows through the wire mesh of the shut water-heater door stands in `hatchBox.waterHeaterSeen` and is drawn from outside only.
- Drawing order: nearest first on most chips. On Apple's chips (`app.tiled`, tried anywhere with `?tiled=1`) grouped by shader, batches in the order of their buffer: their browsers send every piece of a batch separately, and the chip itself finds out what is covered.
- `weld.js`: corners of a mesh that are equal bit for bit are stored once (`?noweld`). Geometry that changes while running needs `usage = DynamicDrawUsage` or an index of its own, or `userData.noWeld`.
- `still.js`: when nothing that can be seen changes, the last picture stays and the graphics chip rests (one picture a second all the same). It looks at everything that can change a picture: camera, places, visibility, materials, pictures, shapes, lamps, values given to shaders; only things in view count (`detailCull.inView`), so the flicker of a flame behind a shut hatch does not matter. `app.still.why` says what kept it drawing; `?stillcheck` draws while resting and lists differences in `app.still.wrong`; `?nostill` turns it off.
- `twosided.js`: a see-through part with two sides has a second mesh for its far side (`userData.twin`), because three otherwise looks its shader up twice in every frame (`?nosplit`).
- `vite.config.js` (`ready-programs`) also drops two of three's switches that double the number of shader programs without changing the picture (one-sided or two-sided, opaque or not). Numbers that differ between materials belong into uniforms (`noSun`, `chromeLook`), not into the text of a shader.
- `ao.js`: ambient shadow works out the direction of a surface once per pixel instead of 13 times; its last step also removes NaN and applies the white balance.
- `asyncnumber.js`: numbers read back from the graphics chip (the exposure meter) come bit by bit through occlusion queries. Never use `readPixels` or `getBufferSubData` in a running frame: both make the page wait for the chip.
- Opaque things are drawn nearest first (`app.nearFirst`), batches last.
- `detailcull.js`: every mesh belongs to a room (camper, cab, engine bay, truck, one per compartment). A closed engine bay or compartment is not drawn at all; meshes too small to see are skipped. `?nocull` turns it off.
- `mirrors.js`: a mirror keeps its picture only while nothing at all has moved. Never reuse it otherwise: only the screen area under the glass is filled in, the rest is leftover memory (it glowed in neon colours once).
- `warmup.js`: pictures, shapes and shaders go to the graphics chip in small slices behind the loading screen, so that the first frame does not freeze. The twelve longest steps go into the time log (`timing.longest`). `?nowarm` skips it.
- `slim.js` (phones only): smaller pictures, plainer materials, and the page's own copies are let go once the chip has them.

- Merge static geometry that shares a material (`mergeGeometries`).
- Avoid thousands of tiny meshes.
- Only the sun casts shadows, plus at most one spot light per module.
- Canvas textures: ≤ 1024² unless it's a screen.
