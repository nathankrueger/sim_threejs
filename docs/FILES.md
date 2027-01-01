# Every file and what it does

Written by `node scripts/files.mjs` from the first comment of each file: change it there, not here. How the parts work together: [ARCHITECTURE.md](ARCHITECTURE.md); which control or detail lives where: [FEATURE_MAP.md](FEATURE_MAP.md).

## The simulator (`src/`)

### src/

- [layout.js](../src/layout.js): LAYOUT CONTRACT — single source of truth for every dimension in the sim. Every module builds against these numbers so the truck, camper shell and camper interior line up.
- [main.js](../src/main.js): Entry point: from an empty page to the open simulator, in this order.

### src/about/

- [about.js](../src/about/about.js): The about page: docs/OVERVIEW.md, docs/EFFORT.md and docs/CORRECTIONS.md as they were when the site was built. The two logs are rewritten with every commit.
- [markdown.js](../src/about/markdown.js): Markdown → HTML for our own notes (docs/*.md): headings, paragraphs, lists, tables with alignment, bold, italics, code, links and pictures.

### src/audio/

- [diesel.js](../src/audio/diesel.js): 6.7L High Output Power Stroke — synthesized turbodiesel V8. An AudioWorklet renders every combustion event sample-accurately.

### src/camper/exterior/

- [ac-ceiling.js](../src/camper/exterior/ac-ceiling.js): Air conditioner, the part inside: a white moulded shroud on the ceiling with soft, waisted sides.
- [ac-cover.js](../src/camper/exterior/ac-cover.js): The air conditioner's cover on the roof, Dometic's low one. Its outline was measured in 5546, 9458 and 5683, its edges in 5614 and 6251 (two cameras, 1 to 3 cm apart).
- [ac.js](../src/camper/exterior/ac.js): Dometic low-profile rooftop AC: the cover on the roof (ac-cover.js) and the unit on the ceiling (ac-ceiling.js). Reacts to sys.acRunning (thermostat-driven).
- [antenna.js](../src/camper/exterior/antenna.js): The TV antenna on the roof, a Winegard RayZar Automatic: a flat drum with an upright wall, a sloping ring that carries the raised lettering and a level top with a clear edge (owner.
- [awning-cloth.js](../src/camper/exterior/awning-cloth.js): The awnings' cloth: its picture, the sheet that is laid anew while an awning moves, the valance, and how it swings once the arms have locked.
- [awning-strips.js](../src/camper/exterior/awning-strips.js): The light strips under the awnings' arms, along the rolls and under the rear cloth's rail: the tape itself, its glare by night, and what the shaders need to know of it.
- [awnings.js](../src/camper/exterior/awnings.js): Power awnings, rebuilt from the photos. SIDE (passenger, 10'5"; stowed 2824, 1370, 9458; out: the owner's night photo of 2026-12-24): a Carefree
- [backup-camera.js](../src/camper/exterior/backup-camera.js): Wireless backup camera left of the door's top corner (5813 from the right, 5911 from below, 1370, 5546, 8330, 5597): a wide black hood like the bill of a cap, its lip bowing out from one pointed wing tip to the other.
- [battery.js](../src/camper/exterior/battery.js): Battery closet on the passenger side, rebuilt after 5662: a slim grey case with a moulded grip under a violet-blue lid, standing on a strip of plywood in the lower two thirds of the opening.
- [bay-pipes.js](../src/camper/exterior/bay-pipes.js): The plumbing bay's fixed fittings (plumbing-bay.js, where the photos are named): drain with its slide valves, tank and walls, jack controller, water lines.
- [bay-pump.js](../src/camper/exterior/bay-pump.js): The plumbing bay's water pump and the sensor board above it (plumbing-bay.js, where the photos are named). x toward the rear, y up from the middle of the door, z out of the opening.
- [bay-room.js](../src/camper/exterior/bay-room.js): What all parts of the plumbing bay (plumbing-bay.js) share: its size inside, directions, printed surfaces, putting a part in its place.
- [bumper.js](../src/camper/exterior/bumper.js): Rear patio deck and everything on it, dimensioned from photos 5813, 5597, 1370, 3057, 8330 (rectified against the door frame).
- [compartments.js](../src/camper/exterior/compartments.js): Exterior compartments and their real contents (photos 5965, 5662, 6070, 1370, 8489, 5421, 5813, 8330). The plumbing bay has its own file.
- [contour.js](../src/camper/exterior/contour.js): Contour of the molded fiberglass body, measured from photos 5813, 5597, 5683, 1370, 5614 (docs/MEASURES.md). The clamshell seam is the widest line.
- [decal-paths.js](../src/camper/exterior/decal-paths.js): Vinyl + raised-letter outlines traced from the owner's photos (5683 driver side, 5813 rear, 2824 passenger side) and rectified into camper coordinates.
- [decals.js](../src/camper/exterior/decals.js): Vinyl graphics and raised lettering. Outlines come from decal-paths.js (traced from the owner's photos). Vinyl is real geometry draped over the contoured shell, so edges stay crisp at any distance.
- [door.js](../src/camper/exterior/door.js): Rear entry door (opens outward, hinged on the passenger edge) with upper + lower windows, one chrome paddle latch (key locks built in), and the full screen door (black aluminum, crossbars, kick panel, slide-open …
- [doorcheck.js](../src/camper/exterior/doorcheck.js): Entry door ↔ screen door clearance check (run headless or from the console): Sweeps the main-door angle 0→open and, for each, the screen-door angle 0→door angle (the screen can never pass the door.
- [doorlatch.js](../src/camper/exterior/doorlatch.js): The entry door's latch. Outside (5813, 5911, measured in both).
- [driver-fittings.js](../src/camper/exterior/driver-fittings.js): Driver-side fittings exactly as in 8489, 3060 and 3061, front → rear: gravity fresh-water dish with its capped spout, a closed white flip-lid port, orange reflector | furnace intake/exhaust.
- [fan-parts.js](../src/camper/exterior/fan-parts.js): Parts of the roof fans (fans.js puts them together): moulded plates, the insect screen, the rotor with its smoked blades, vent frame, lid and printed decals.
- [fans.js](../src/camper/exterior/fans.js): Roof fans: the main one over the aisle by the door (Airxcel MaxxFan with rain sensor and remote: smoked lid that a motor lifts, 3 speeds) and the vent over the wet bath (lid cranked open by hand).
- [fridge-back.js](../src/camper/exterior/fridge-back.js): What one sees of the refrigerator through its outside hatch, rebuilt after 3129 and 3128.
- [front-jack.js](../src/camper/exterior/front-jack.js): Front jack with its swing-out bracket, from 3061, 3062 and 5683 (driver's side), 9458 and 2824 (the other): the same tube and cast head as at the rear, its high side outward; crank stub toward the cab.
- [generator.js](../src/camper/exterior/generator.js): The owner's Honda EU2200i (product photo from the user, 2026-12-23): black control face, red body, red carry handle, fuel cap on its black riser.
- [hatch-light.js](../src/camper/exterior/hatch-light.js): Daylight inside the exterior compartments. The boxes behind the hatch doors sit within the cabin's light zone, so they used to be lit as "indoors": pitch black, with a hard edge where the zone ends.
- [hatch-parts.js](../src/camper/exterior/hatch-parts.js): Parts of the moulded compartment doors, from the photos of the open ones: 5662 (battery: white frame with a recessed ledge, screws, black rubber on the inner lip.
- [hatch-skin.js](../src/camper/exterior/hatch-skin.js): The painted aluminium of the hatch doors and their frames (6070, 2824, 9458): cooler than the cream wall, as glossy, and as calm: it looks like the fibreglass body beside it (owner, 729).
- [hatch.js](../src/camper/exterior/hatch.js): Generic exterior compartment: moulded frame, hinged door, latches, the box behind it. The parts are in hatch-parts.js, the paint in hatch-skin.js, the daylight inside the box in hatch-light.js.
- [heki-bow.js](../src/camper/exterior/heki-bow.js): The bow that opens the skylight, as on the real Midi Heki with a lever (the owner's pictures, 2026-12-26; 3078 shows arm and guides through the flyscreen).
- [heki-inside.js](../src/camper/exterior/heki-inside.js): The skylight as one sees it from the bed (3078, 3085, 3121, 8408, 2796).
- [heki-lid.js](../src/camper/exterior/heki-lid.js): The skylight from outside: a flat stepped foot on the roof and on it one low white lid. Its four sides lean in and bulge a little.
- [heki-motion.js](../src/camper/exterior/heki-motion.js): How the skylight's bow moves, in plain numbers (shapes: heki-bow.js; test: tests/heki.test.mjs). After the owner's pictures of the real Midi Heki (2026-12-26).
- [heki.js](../src/camper/exterior/heki.js): Dometic Midi Heki (lever version) skylight over the bed: a lid with a bowed pane, hinged at the FRONT edge (heki-lid.js), opened by a bow handle in the shaft, above the blinds: it rests on an oval knob.
- [index.js](../src/camper/exterior/index.js): Camper shell + everything on it or through it (Northern Lite 10-2EXCD LE wet bath). See docs/ARCHITECTURE.md (ownership) and docs/FEATURE_MAP.md (photo mapping).
- [jack-rear.js](../src/camper/exterior/jack-rear.js): What holds a rear jack and drives it (5813, 5911, 5597, 8489, 8330; every size through their solved cameras).
- [jacks.js](../src/camper/exterior/jacks.js): HappiJac electric jacks (4): white square outer tubes on corner brackets, inner legs that drive down to the ground on round feet, motor whine while they run.
- [lights.js](../src/camper/exterior/lights.js): Exterior lighting: clearance/marker lamps (5 amber cabover, 3 red rear ID, corner + side markers) as one 'ext.markers' fixture wired to the truck's running lights; oval LED stop/tail/turn lamps reading …
- [lp-rack.js](../src/camper/exterior/lp-rack.js): What carries and connects the two cylinders in photo 5965: white steel pan on ball-bearing slides, retaining tabs, threaded rod with hold-down bar and wing nut, two-stage auto-changeover regulator (Fairview) with its …
- [lp-tank.js](../src/camper/exterior/lp-tank.js): 20 lb Manchester grill cylinder as it stands in the owner's propane closet. Photo 5965, measured with a camera solved from the vinyl swoosh, the door frame and the cylinders themselves (heights above the foot).
- [merge.js](../src/camper/exterior/merge.js): Draw-call reduction for the camper exterior: after everything is built, meshes that never move on their own are merged per material into one mesh under their nearest moving ancestor (the "anchor"), so hinged doors, …
- [nose-letters.js](../src/camper/exterior/nose-letters.js): The nose wordmark's own letters: NORTHERN in upright wide slab capitals and the script Lite with its feather. Measured on IMG_2772 letter by letter (the nose is crowned, so each one was straightened on its own); units.
- [outlet.js](../src/camper/exterior/outlet.js): The 120 V outlet low on the passenger's wall, just above its lower edge: a white weatherproof box lying on its side (owner, 2026-12-24). Outside after 3128 (from above), 6070 (from below), 9458 and 5546: 12 x 7.7 cm, …
- [pleat-shade.js](../src/camper/exterior/pleat-shade.js): Pleated cloth shade hung from its top edge (entry door, 3092, 3093, 3108): the folds near the top are pulled almost flat by the weight below them, the lower ones stay gathered.
- [plumbing-bay.js](../src/camper/exterior/plumbing-bay.js): Plumbing bay behind the driver side's rear lower door, rebuilt after 3063 (from the rear), 3064 (from the front, lamp on) and 2701 (from above).
- [plumbing-parts.js](../src/camper/exterior/plumbing-parts.js): Fittings for the plumbing bay, as 3063, 3064 and 2701 show them.
- [porch-light.js](../src/camper/exterior/porch-light.js): Porch lamp, one product in two places: beside the entry door (5813, 5911, 5597) and under the passenger side's rear speaker (1370, 9458).
- [rear-fittings.js](../src/camper/exterior/rear-fittings.js): Fittings on the camper's rear wall: ladder, grab handle, licence lamp with its stamped bracket. Every size was read from 5813, 5911, 3059 and 8330 through their solved cameras (scripts/match.mjs), about 5 mm uncertain.
- [rear-steps.js](../src/camper/exterior/rear-steps.js): The fold-up entry steps on the rear deck. Measured from photos 1370, 5813, 5911, 3057, 3059 (down) and 8489, 5683, 2824, 5546 (folded).
- [roof-bed.js](../src/camper/exterior/roof-bed.js): What lies on the roof follows it. Parts are built flat, set on the plane that touches the roof at their middle, and then bent here.
- [roof.js](../src/camper/exterior/roof.js): Roof hardware: 3×200 W solar panels on Z-brackets with cabling, the TV antenna (antenna.js) with its lead, fridge roof vent, plumbing vent caps. Placement from photos 5614 / 6251 / 2772.
- [sewer.js](../src/camper/exterior/sewer.js): Sewer outlet under the plumbing bay. 5911 shows it from below: a square black flange plate screwed to the underside, a short 3" stub with bayonet lugs, a white cord looped round it and running to the middle of the cap.
- [shell.js](../src/camper/exterior/shell.js): Fiberglass clamshell: outer body (filleted side profile extruded across the full width), basement that drops into the truck bed, interior substrate (wallpaper walls, felt ceiling, floors, bed platform) and the …
- [shower.js](../src/camper/exterior/shower.js): Outdoor shower on the driver's side: one rounded bead as frame, a lid like a low pyramid whose four slopes start right at its edge and meet in soft valleys, SHOWER raised in its middle, a finger groove from the upper …
- [tray-goods.js](../src/camper/exterior/tray-goods.js): What lies in the long tray under the entry door (3059, 3058): at its outer end a black tool bag whose webbing handle hangs over the rim, further in an olive canvas bag with a black strap, and over it the thick black …
- [util.js](../src/camper/exterior/util.js): Shared helpers for the camper exterior: openings ("cut volumes"), wall placement frames, rounded-slab body generator, profile sweeps and small hardware factories.
- [utilities.js](../src/camper/exterior/utilities.js): Utilities outside: the furnace vent's roar, the shore-power cord and pedestal (the fittings themselves are in driver-fittings.js), exterior speakers and the range-hood vent on the passenger side.
- [water-heater.js](../src/camper/exterior/water-heater.js): The Suburban water heater behind its door on the driver's side, from 3061 (shut) and 3062 (open): a painted sheet-metal door on a wire bail, let down it hangs from its lower edge.
- [windows.js](../src/camper/exterior/windows.js): Dometic S4-style hinged windows (top-hung, push-out on friction stays) with the integrated cassette: flyscreen pulls DOWN from the top rail, flat canvas heat-shield shade pulls UP from the bottom rail.

### src/camper/interior/

- [converter.js](../src/camper/interior/converter.js): The power converter in the front bench's aisle face (3104, 3105, 3106): one black panel, grained, 29.5 x 21 cm, with a broad sloping edge on top; on its left the louvres of the converter's fan (it charges the batteries.
- [dinette.js](../src/camper/interior/dinette.js): Face-to-face dinette, driver side (2340, 2818, 3077, 3095, 3102–3106, 3109–3117, 5576).
- [dome-light.js](../src/camper/interior/dome-light.js): The twin-lens dome light that hangs everywhere in the camper: its shape and the pictures of its lenses. Where they hang, and their light: lights.js.
- [duvet.data.js](../src/camper/interior/duvet.data.js): Generated by scripts/cloth/duvet.mjs (cloth simulation). Int16 per point: x·1e4, y·2e4, z·2e4, s·1e4, t·1e4
- [extinguisher.js](../src/camper/interior/extinguisher.js): Fire extinguisher in its bracket on the cabinet's side, beside the entry door. Places from 3122, 3069 and 3070 together (their rays miss each other by 1 to 4 mm): white bottle 7.6 cm thick, 30 cm to the neck.
- [floor-pile.js](../src/camper/interior/floor-pile.js): What lies on the camper's floor: the cut-pile carpet and the chenille door mat, as shapes whose shades say how the pile lies. Their pictures come from core/recipes.js, their places from trim.js.
- [fridge-food.js](../src/camper/interior/fridge-food.js): What was in the fridge in IMG_6518, shelf by shelf (own plain labels instead of the brands). Local frame: x left → right as you look in, y up, z toward you. Origin of every item: the middle of its footprint.
- [fridge.js](../src/camper/interior/fridge.js): The fridge: a Dometic Americana II DM2672R (product number on its back, 3129), black glass, freezer over fridge, both doors hinged on the entry side. Outside and fridge part after 6518, 3108 and 5576, all measured …
- [frontbay.js](../src/camper/interior/frontbay.js): What lies under the front bench of the dinette (3115, 3116, 3117), places solved from the three photos (2 to 3 cm).
- [fronts.js](../src/camper/interior/fronts.js): Doors, lids, drawers and pulls of the camper's cabinets, with what is behind them: hinges, catches, gas struts, slides (3091, 3092, 3096, 3108, 3109). All of them are built in a run's frame (makeRun in kit.js).
- [furnace.js](../src/camper/interior/furnace.js): The 20,000 BTU furnace in the front dinette bench: a round vent in either bench's aisle face (3104, 3105, 3102, 2818; the foil duct to the front one: 3115). The louvred grille beside it is the charger's (converter.js.
- [hinge.js](../src/camper/interior/hinge.js): The concealed hinges of every cabinet door, a compact hinge for a face frame, measured in 3108 (pantry door open) with 3072 and 3091.
- [index.js](../src/camper/interior/index.js): Camper interior — Northern Lite 10-2EXCD LE wet bath. Orchestrates every interior module; each is isolated so one failure doesn't take down the rest. Owns device-bus ids 'tv' and 'radio'. See docs/FEATURE_MAP.md.
- [kit.js](../src/camper/interior/kit.js): Shared kit for the camper interior: dimensions, local materials, boards and boxes, cabinet carcasses, registers, colliders, small displays. Doors, drawers and pulls: fronts.js (handed on from here).
- [lights.js](../src/camper/interior/lights.js): Interior LED fixtures — only what the photos show, each switchable on its own lens, OFF at load: Hood, oven and fridge lights live with their appliances. Everything dies with 12V.
- [merge.js](../src/camper/interior/merge.js): Draw-call reduction: after the interior is built, every STATIC mesh that shares a look with others (same material, or an identical-looking material) is baked into one merged mesh per look.
- [nose.js](../src/camper/interior/nose.js): The cabover's nose is rounded in plan and slopes back above the tip; interior parts are mostly built from square boxes, whose corners stuck out through the fiberglass there (user, twice).
- [panels.js](../src/camper/interior/panels.js): Wall controls. • Door wall (photo 5603, on the closet stile beside the entry): tank/battery • Bath front wall facing the dinette: clock, fan remote, tank monitor, thermostat (wall-devices.js).
- [radio-wall.js](../src/camper/interior/radio-wall.js): What hangs on the front wall under the radio (4465; 2338, 2796, 3101, 3107, 6178).
- [radio.js](../src/camper/interior/radio.js): FURRION wall stereo on the rear-facing bulkhead at the forward end of the kitchen counter, just right of the wood-framed bed opening (photos 3085, 4465).
- [remote-cubby.js](../src/camper/interior/remote-cubby.js): Inside the little cubby by the entry door (3070): a mitred edging of solid oak round the opening, a brown roller catch under its top, and on the papered floor the HappiJac's remote, whose keys drive the four jacks.
- [smoke-alarm.js](../src/camper/interior/smoke-alarm.js): Smoke alarm on the felt ceiling just aft of the bed opening (3085 top right, 3076). Measured in 3085: ring 140 mm across, 57 mm deep; a waisted neck with two rows of vent slots, eleven to the turn.
- [soft.js](../src/camper/interior/soft.js): Soft goods: channel-stitched cushions, arched padded valances, the rumpled duvet, pillows. Geometry (plus UVs / grain direction) and the fabrics only used here. Carpet and mat: floor-pile.js, the dome lights: …
- [speaker.js](../src/camper/interior/speaker.js): The round black speaker of the camper's radio, one product in three places: the end of the cubby by the bed, the ledge beside it (3079, 3083, 3088, 3090) and the front dinette bench (3095, from behind 3116).
- [trim.js](../src/camper/interior/trim.js): Interior finish trim: pale beads where walls and upper cabinets meet the ceiling, vinyl plank floor with the beige carpet and the grey door mat over it.
- [tv-back.js](../src/camper/interior/tv-back.js): The back of the television and its cables, measured in 3086 (from behind), 3087 (from above), 3084 and 3090 (its edge). Lengths in metres in the set's own frame.
- [tv.js](../src/camper/interior/tv.js): ~24" Jensen LED TV on a double-jointed arm, bolted to the wood box beside the bed opening. Measured over seven photos at once (3084 to 3090; the arm's places agree within 2 mm).
- [wall-device-prints.js](../src/camper/interior/wall-device-prints.js): White print on the devices of the bath's front wall, traced from 3066 after squaring each face up. Millimetres from the face's top left corner, y down; flat [x0,y0,x1,y1,...] outlines, holes by the even-odd rule.
- [wall-devices.js](../src/camper/interior/wall-devices.js): The four devices on the bath's front wall, facing the dinette (3066 and 3065 straight on, 5576 and 2340 in the room): Northern Lite clock, MaxxAir fan remote in its holder, KIB Micro-Monitor, Coleman-Mach thermostat.
- [wall-plates.js](../src/camper/interior/wall-plates.js): The black plates on the control wall by the entry door and the one over it (3122, 3069, 3070, 3067): solar controller, awning switches, battery disconnect, camera and porch light. Places and sizes.

### src/camper/interior/bath/

- [clip.js](../src/camper/interior/bath/clip.js): The catch of the medicine cabinet (the owner's three close-ups, 2026-12-29; 3075, 3073, 3074): one strip of white plastic, 27.5 mm high all along. A flat tab stuck on the face of the frame's right side.
- [fixtures.js](../src/camper/interior/bath/fixtures.js): Everything mounted on the molded bath unit (3073–3075): oval sink, two-knob faucet with the shower hose on it, hand shower in its wall holder, medicine cabinet and its contents, towel on a rod, curtain track, toilet …
- [index.js](../src/camper/interior/bath/index.js): Wet bath, driver-rear corner (3072–3075, 3093, 3094): the molded fiberglass unit (mold.js), its fixtures (fixtures.js) and toilet (toilet.js) behind a wood-panelled wall.
- [medicine.js](../src/camper/interior/bath/medicine.js): What stands on the medicine cabinet's shelves (3075, read off at full size).
- [mold.js](../src/camper/interior/bath/mold.js): The wet bath's molded fiberglass unit (3073, 3074, 3075, 3094): one continuous glossy surface. Sizes: six photos (3072 to 3075, 3092, 3094) solved together with one and the same lens (docs/MEASURES.md, "Wet bath").
- [paperhood.js](../src/camper/interior/bath/paperhood.js): The toilet paper's splash cover on the bath's rear corner (3073, 3074; its sides, ribs and low screws from a magazine's close-up of the same cover in a 10-2 EX): one piece of white glossy plastic.
- [parts.js](../src/camper/interior/bath/parts.js): Small geometry helpers shared by the bath fixtures and the spice rack.
- [spicerack.js](../src/camper/interior/bath/spicerack.js): Pull-out spice rack behind the narrow door beside the bath (3072 + user: "the door swings open, then a metal rack with 3 levels pulls out").
- [toilet.js](../src/camper/interior/bath/toilet.js): White RV toilet, the low kind (Thetford Aqua-Magic V: rim 13.5 in over the floor, 38 cm wide, 45 long; the sticker in its lid names the maker).
- [towel.data.js](../src/camper/interior/bath/towel.data.js): Generated by scripts/towel.py: the print on the towel in the wet bath (3073, 3074), as outlines in half millimetres from the upper left corner of a field of 505 x 850 mm: number of corners, then x, y of each; Int16.
- [towel.js](../src/camper/interior/bath/towel.js): The towel over the rod in the wet bath (3073, 3074): a black surf towel, "Hurley" in blackletter down its whole length, read from below: H, u, r, l; the rest goes over the rod to the back.

### src/camper/interior/bed/

- [bedding.js](../src/camper/interior/bed/bedding.js): The bed: platform, mattress, the rumpled striped cover and the pillows (3083, 3085, 3088, 3103).
- [cabinets.js](../src/camper/interior/bed/cabinets.js): The two cabinets at the foot of the bed: the cubby under the TV on the passenger's side (3080, 3083, 3088 to 3090), the closet on the driver's (3081, 3085). In the cubby's end sits a round speaker.
- [cabwindow.js](../src/camper/interior/bed/cabwindow.js): The window toward the truck's cab, low in the front wall between bench and kitchen, with its two black curtains (3105, 3107, 2796).
- [common.js](../src/camper/interior/bed/common.js): What several parts of the cabover share: measures (docs/MEASURES.md; x forward, y up, z toward the passenger, metres) and two small helpers.
- [drape.js](../src/camper/interior/bed/drape.js): The privacy drape across the bed's opening (3119 to 3121, 3081) and the rail on the bed's side of the wall that it runs in (2802, 3080).
- [index.js](../src/camper/interior/bed/index.js): Front wall and cabover bedroom (3079 to 3090, 3085, 3107, 3119 to 3121, 2796, 3105), one file for each part.
- [ledges.js](../src/camper/interior/bed/ledges.js): The ledges under the side windows with two lift lids each (3079, 3083, 3088, 3089).
- [nose.js](../src/camper/interior/bed/nose.js): The rounded nose over the pillows (3079, 3083, 3085, 8408): cloth on the slope, a strip of wood at its foot, the arched black valance under the ceiling and the two over the side windows.
- [opening.js](../src/camper/interior/bed/opening.js): The front wall and the wood round the bed's opening (3085, 3107, 3109, 3119), and the wood box beside it that carries the TV (3086, 3087, 3089, 3090). The wall is ONE plane. The opening is low only in the middle.

### src/camper/interior/kitchen/

- [bowl.js](../src/camper/interior/kitchen/bowl.js): The drop-in stainless sink of photo 3097: a rim with a faucet ledge at the back, sloped walls with big rounded corners, coved into a brushed floor, and a basket strainer in the middle.
- [burner.js](../src/camper/interior/kitchen/burner.js): One burner of the Furrion cooktop from 3099 and 3100: cast cap with FURRION across it, aluminium flame ring, hot gas tube, igniter on its bracket. All three burners are the same size (caps 68 mm). Metres.
- [cabinet-goods.js](../src/camper/interior/kitchen/cabinet-goods.js): What stands in the kitchen-side cabinets in the photos: wardrobe (3071), pantry (3108), the middle and over-hood uppers (3091). Plain colours instead of brands. Run-local frame.
- [cabinets.js](../src/camper/interior/kitchen/cabinets.js): Passenger-side casework, rebuilt to the photo inventory (3068–3072, 3091, 3092, 3096, 3108, 3122, 5576, 6178, 6518), rear → front: 1. rear-corner unit.
- [cooktop-cover.js](../src/camper/interior/kitchen/cooktop-cover.js): The cooktop's cover (3098 and 6178 shut, 3099 half folded, 3100 and 2817 up): two panes of smoke-grey glass, about half the light goes through each.
- [cooktop-pan.js](../src/camper/interior/kitchen/cooktop-pan.js): What lies under and around the grate (3098–3100, 7879): black porcelain pan with a pressed floor and a raised dome round every burner hole, the galvanised box below, the slotted vent rail behind, louvres along the …
- [counter.js](../src/camper/interior/kitchen/counter.js): The counter: one piece of laminate from the partition to the front wall, notched round the drop-in range (3098), its front edge turned down, and along the corner in between a strip of oak, cut at 45 degrees between …
- [faucet.js](../src/camper/interior/kitchen/faucet.js): The kitchen's tap: chrome, one round arch, a pull-down head, on its right side a thick barrel with a flat lever. Frame: y from the sink's rim, spout toward -z (the aisle), lever toward -x (viewer's right).
- [flames.js](../src/camper/interior/kitchen/flames.js): Propane flames of the cooktop: each port of a burner ring burns with a small, sharp light-blue cone inside a longer, hardly visible blue mantle that bends upward.
- [furrion.js](../src/camper/interior/kitchen/furrion.js): The maker's name as it stands on the hood and on the radio (6178, 4465): wide thin capitals, the F made of three strokes, the upper bar of each R cut loose from its stem.
- [grate.js](../src/camper/interior/kitchen/grate.js): The one-piece cast grate of the Furrion cooktop, laid out from close-ups 3100 and 3099 rectified to plan (both camera poses solved together, 0.4 mm rms).
- [heater-panel.js](../src/camper/interior/kitchen/heater-panel.js): Suburban's water-heater switches on the panel between the sink's tray and the forward drawer: GAS ON, RESET, ELECTRIC ON, and the warning sticker under them (3096, 2338, 6178).
- [hood.js](../src/camper/interior/kitchen/hood.js): Furrion 12V range hood under the over-hood cabinet (6178): stainless shell, underside sloping down to the wall with its slotted filter, strip light behind the front lip, two push buttons (fan / light), fan sound.
- [knobs.js](../src/camper/interior/kitchen/knobs.js): Knob panel of the Furrion range (3101, 3098, 7879, 2817): five heavy knobs of satin cast metal, each a wide collar on the panel, a translucent ring that can light up, a printed skirt and on it a broad grip across the …
- [microwave.js](../src/camper/interior/kitchen/microwave.js): Contoure stainless RV microwave in the forward kitchen upper (photo 3091). Left-hinged door in one sheet of black glass, opened by the big push button.
- [outline.js](../src/camper/interior/kitchen/outline.js): Plan outlines with a true radius at every corner, and walls with a rolled top edge lofted along them.
- [oven-door.js](../src/camper/interior/kitchen/oven-door.js): The oven's drop-down door (3101, 3103, 6178, 2338, 2817, 5576). In front a pane of black glass with a stainless strip along its foot and a silver bar handle.
- [oven-inside.js](../src/camper/interior/kitchen/oven-inside.js): The inside of the Furrion oven, measured from 3101 (camera pose solved from the four corners of the opening, taken as 458 mm wide; the front rail of the rack then lies level to 2 mm).
- [oven-mouth.js](../src/camper/interior/kitchen/oven-mouth.js): The black enamelled front round the oven's mouth, seen while its door is open (3101, 5576).
- [oven.js](../src/camper/interior/kitchen/oven.js): The oven of the Furrion range as one thing: cavity with rack and pizza, the enamelled front round its mouth, the drop-down door with handle and towels, its lamp and the switch that lights it.
- [pizza-bake.js](../src/camper/interior/kitchen/pizza-bake.js): The pizza's numbers (pizza.js says what it is and makes the parts from them): worked out by another core (core/far.js), because they take half a second. Everything is laid out on one flat map in millimetres.
- [pizza.js](../src/camper/interior/kitchen/pizza.js): A home-baked pepperoni pizza for the oven (user: "make it look real"; in 5576 one is being pulled out of this very oven). Its shapes and pictures are sums of a few fields of noise: pizza-bake.js, which another core …
- [plan.js](../src/camper/interior/kitchen/plan.js): Where everything stands along the kitchen's wall, rear to front, in the world's x (docs/MEASURES.md).
- [range-dims.js](../src/camper/interior/kitchen/range-dims.js): The oven's measures in the range's own frame: y from 4.5 mm under the counter's top (RANGE_SINK), z from the range's front line (5 mm behind the column's face) toward the aisle, x from its middle.
- [range.js](../src/camper/interior/kitchen/range.js): Furrion 21" 3-burner gas range with oven (photos 2817, 6178, 7879, 5576). Knobs, viewer's left → right (user-confirmed).
- [sink.js](../src/camper/interior/kitchen/sink.js): Drop-in stainless sink (3097) with its black cutting-board cover, and what the tap (faucet.js) does: on and off, hot, warm and cold, the stream of water, splashes and steam.
- [sponge-tray.js](../src/camper/interior/kitchen/sponge-tray.js): The sink's tilt-out tray: a white tray as wide as the opening, in it a sponge and the sink's basket strainer; under each end a small steel hinge (3107)
- [towel-holder.js](../src/camper/interior/kitchen/towel-holder.js): The paper towel holder on the wall over the counter, forward of the window (2338, 3096, 6178, 2796).
- [towels.js](../src/camper/interior/kitchen/towels.js): The two towels over the oven handle (3103, 3101, 2338, 7879): an off-white waffle towel toward the sink, a yellow terry cloth toward the fridge. Each is one closed sheet laid over the bar, with folds that grow downward.

### src/core/

- [adapt.js](../src/core/adapt.js): Slow pictures: governor.js decides from how long they take, here it is carried out. The canvas keeps its size, only the pictures under it change (resizing a canvas clears it, and showed a black frame each time).
- [anim.js](../src/core/anim.js): Animation primitives. Almost every moving part in the sim is a 0..1 parameter (door angle, drawer travel, awning extension) driven by an Actuator, with an `apply(t)` callback that poses the geometry.
- [ao.js](../src/core/ao.js): Soft shadow in corners and under things (after three's GTAO), without its grain and bands and for a fraction of the work: from close up it was a third of the whole picture's time.
- [app.js](../src/core/app.js): The app: one object that everything else hangs on to (`app`): scene, camera, the rig's root, the kinds of view (orbit / walk / seat), the shared state of all parts, and the main loop.
- [asyncnumber.js](../src/core/asyncnumber.js): A number from the graphics chip without waiting for it. Every way of reading pixels back (also the "asynchronous" ones) makes the page stand still until the chip has worked off all it was given, a frame or two.
- [attempt.js](../src/core/attempt.js): A phone that runs out of memory closes the page or takes the graphics away, and the browser starts the page again from the beginning, without a word.
- [audio.js](../src/core/audio.js): Audio engine: everything is synthesized (no sample files). Provides positional sources tied to Object3Ds, looping noise/oscillator beds and one-shot effects. Sources declare a `zone` ('outside' | 'camper' | 'cab').
- [batch.js](../src/core/batch.js): Many small parts, one draw. The rig has some 1,500 parts painted in one plain colour (knobs, brackets, hinges, trim), nearly each with a material of its own, and three.js hands every one of them to the graphics chip …
- [bench.js](../src/core/bench.js): ?bench: how fast is this very device, and what holds it up? Four views, each drawn in several ways; the table on the screen is meant to be photographed.
- [bend.js](../src/core/bend.js): Bent metal in every shader of the rig: each corner looks up in a small picture with depth (32 × 12 × 24 points, drive/crush.js.
- [bendstate.js](../src/core/bendstate.js): Whether the rig's shaders know how to bend (bend.js holds their text, precompile.js makes them). By itself, so that whoever asks does not bring that text in before explode.js has put in its own.
- [clash.js](../src/core/clash.js): Doors, lids and drawers never go through each other (user, 2026-12-23).
- [colliders.js](../src/core/colliders.js): The boxes that stop or carry you when you walk (app.colliders). Parts of the rig register theirs with app.addCollider(); onfoot.js walks on and against them, mirrors.js asks what hides a mirror.
- [daylight.js](../src/core/daylight.js): The light of the hour: sun, moon, stars, fog and the evening sky, and the blurred picture of the sky that lights and is mirrored by everything (`scene.environment`).
- [detailcull.js](../src/core/detailcull.js): What can't be seen is not drawn, and the picture stays exactly the same (scripts/lossless.mjs proves it).
- [download.js](../src/core/download.js): Downloads. Files are read as they arrive, so the loading screen can say how much is there, a broken connection is picked up again, and the page opens as soon as the first picture is complete.
- [eveningsky.js](../src/core/eveningsky.js): Sky for low sun, twilight and night (by day the forest photo has its own). Colours follow the sun's height through a palette taken from an evening like IMG_1518.
- [explode.js](../src/core/explode.js): "Explode" demo (user): every separate shape of the rig drifts slowly outward, so the thousands of shapes it is built from can be seen.
- [exposure.js](../src/core/exposure.js): The eye. Going from the sun into a dim room, a camera opens up: here the exposure follows the light where you stand, corrected by the picture itself (viewmeter.js), and settles as a phone's does.
- [far.js](../src/core/far.js): Work for the other cores. A second and a half of the building was painting: grain, carpet, tyre tread, the pizza, a million pixels of sums each, while the page could do nothing else. These recipes (recipes.js.
- [farworker.js](../src/core/farworker.js): another core: takes the name of a recipe and gives back its numbers (far.js)
- [fastpath.js](../src/core/fastpath.js): Less work per frame, same picture.
- [fetcher.js](../src/core/fetcher.js): Fetching and unpacking files, away from the page: loadworker.js runs this on another core, so files keep arriving and are unpacked while the page builds the rig.
- [fingerprint.js](../src/core/fingerprint.js): 106 bits from the text of a program: enough that two different ones never share it
- [flatwalk.js](../src/core/flatwalk.js): three.js walks through the whole tree of objects for every picture, and a frame has several: the main one, a mirror, a light probe.
- [gate.js](../src/core/gate.js): The page either runs or says plainly why not. An old computer stood at "Building the rig" for ever because its browser had no 3D graphics, and a phone crashed again and again (the owner's mother, 2026-12-24).
- [geom.js](../src/core/geom.js): Geometry helpers shared by every builder.
- [geomfast.js](../src/core/geomfast.js): The same sums as three.js, without an object or a function call for every number.
- [gi.js](../src/core/gi.js): Baked global illumination. scripts/gi/bake.mjs path-traces light bouncing through the real rig into three irradiance volumes (outside, camper, truck cab).
- [gloss.js](../src/core/gloss.js): Gelcoat gloss. Hand-laid fibreglass is shiny but never flat: the reflections of trees and sky bend along the panels (IMG_5546, the striplights in IMG_2772), with no orange peel, however close one looks (3060, 3061).
- [governor.js](../src/core/governor.js): Keeps the picture moving on slow graphics chips. Everything a device can do is done: it starts at full quality, and only a device that cannot keep up gives something away, in this order: At the first step adapt.js …
- [groundcover.js](../src/core/groundcover.js): The ground around the rig, and the photo world it fades into. - photoDome(): the 360° photo, flat near the rig and rising into walls further out. The walls back off - groundMaterial().
- [headspace.js](../src/core/headspace.js): Where a head can be, in the camper and round the rig (walker rule 6: the camera is never inside anything that is drawn).
- [input.js](../src/core/input.js): Keys, mouse and fingers on the picture: walking keys, looking round, zooming, pointing at things and using them. (Buttons and lists over the picture: ui/hud.js; the joystick: ui/touch.js.) State it keeps on app: …
- [interact.js](../src/core/interact.js): Interaction registry: anything clickable registers here. Picking is done by raycasting from the mouse (orbit mode) or the screen-center crosshair (walk mode). Hover shows an outline + tooltip; click calls `action()`.
- [lampshadows.js](../src/core/lampshadows.js): Soft shadows for the camper's ceiling lamps (3096: the faucet and the paper roll shade the wall behind them; 3066: so do the clock and the remotes).
- [lens.js](../src/core/lens.js): The camera's lens: how much of the world fits on the screen, zoom, and the fisheye of very wide views. The fisheye is written down twice, side by side here.
- [lights.js](../src/core/lights.js): Switchable light fixtures. IMPORTANT: real THREE lights are created once and never added/removed or hidden — "off" is intensity 0 — so toggling never triggers a shader recompile.
- [lightshader.js](../src/core/lightshader.js): The light in the shader: what lightzones.js puts into every lit material of the rig in the place of three's own lines. One loop over sun, moon and all lamps, each only in its own room (zones.js) and with the mirror …
- [lightzones.js](../src/core/lightzones.js): Light stays in its room. Lamps cast no shadows of the usual kind, so without this their light passes straight through the camper's and the cab's walls and lights the trim outside as rows of bright dots.
- [loadworker.js](../src/core/loadworker.js): another core: fetches files and unpacks them (fetcher.js) for download.js
- [lod.js](../src/core/lod.js): As many triangles as can be seen. The rig is modelled down to rounded edges of half a millimetre; from six metres away three quarters of its three million triangles were smaller than half a pixel.
- [lodpick.js](../src/core/lodpick.js): Which of a part's lists of triangles will do from here? Asked for every big part in every picture (batch.js, patches.js); the lists themselves are made once, by lod.js, where it says why.
- [lodworker.js](../src/core/lodworker.js): lod.js on another core: simpler lists of triangles for one shape, each made from the full one so that its error is really what it says
- [made.js](../src/core/made.js): Shapes worked out beforehand. Half of the time the rig takes to build goes into a few hundred skins, castings and cushions that come out the same on every visit. After each build scripts/shapes.mjs opens the page …
- [materials.js](../src/core/materials.js): Named PBR material library. Materials are created lazily and SHARED — never mutate a shared material for per-object state (e.g. a light glowing); call `mat(name).clone()` or `emissiveMat()` for that.
- [measure.js](../src/core/measure.js): What is this very device's graphics chip busy with? Apple's chips do not tell how long a step takes, and they work in another way than the computer the simulator is made on, so what helps here may not help there.
- [mirrors.js](../src/core/mirrors.js): Real mirrors. A mirror made from mat('mirror') only reflects the outdoor environment map, so the bathroom mirror showed the forest.
- [moulded.js](../src/core/moulded.js): Small moulded plastic parts: closed outlines, inset rings and rounded edges, made into one smooth-shaded shell with flat-projected UVs (wall devices, porch lamps, backup camera).
- [noise.js](../src/core/noise.js): Small, fast, tileable gradient noise + helpers for procedural textures.
- [oneshader.js](../src/core/oneshader.js): One shader for (nearly) everything. three.js writes a shader of its own for every combination of features a material has.
- [onfoot.js](../src/core/onfoot.js): Walking through this very rig: the floors, walls and rails you walk on and against, the room there is for the head, and one step for every picture. The rules of walking themselves are in walker.js (plain arithmetic), …
- [outgain.js](../src/core/outgain.js): How much of the outdoor light reaches the picture (a shader uniform shared by everything outdoors).
- [outline.js](../src/core/outline.js): The outline round what the pointer is on. three's own pass draws the whole scene once more for it (only its depth, without the part), and walks through all objects three times to hide and show them.
- [pace.js](../src/core/pace.js): Work for the graphics chip in small parcels. The browser draws the loading screen on the same chip, and cannot do it in the middle of a parcel.
- [packed.js](../src/core/packed.js): How the packed downloads are laid out. Shared by the page and by scripts/pack.mjs, so both always agree; no browser or three.js needed here.
- [patches.js](../src/core/patches.js): Big parts in small patches. "All painted panels of the truck" is one part of 230,000 triangles.
- [patchsplit.js](../src/core/patchsplit.js): How patches.js sorts the triangles of a big part into patches. On its own, without three.js, because it runs on another core.
- [patchworker.js](../src/core/patchworker.js): patches.js on another core
- [photoenv.js](../src/core/photoenv.js): Photographic environment: a real 360° HDR photo (Poly Haven "forest_slope", CC0) is both the visible surroundings — projected onto the ground so you stand inside the photo (groundcover.js) — and the image-based …
- [pickat.js](../src/core/pickat.js): What is at this spot of the picture? For the tools (scripts/match.mjs), not used by the page itself.
- [postchain.js](../src/core/postchain.js): From the scene to the screen: the steps a picture goes through, in order. The scene (several samples per pixel, half floats), corner shadows with the white balance (ao.js.
- [precompile.js](../src/core/precompile.js): Every shader the scene needs is made behind the loading screen, for the very kind of picture it will be drawn into. Called by main.js as app.precompile(), when the rig stands and preheat.js has handed over the …
- [preheat.js](../src/core/preheat.js): Shader programs compiled while the rig is still being built. Compiling is half of the loading time of a computer, and it used to start only when everything stood there, because only then three.js knows what it needs.
- [qa.js](../src/core/qa.js): Build-time geometry QA. Catches parts placed where they physically can't be (floating above the roof, poking out through the shell below the wings). Meshes whose CENTER is outside their allowed region are hidden.
- [raychunks.js](../src/core/raychunks.js): What does the mouse point at? three.js asks every triangle of a mesh whose ball the ray touches, and from inside the camper that is the whole shell: 30 ms for each look, fifteen looks a second.
- [recipes.js](../src/core/recipes.js): Pictures that are nothing but sums, by name, so that another core can paint them (far.js) while the page builds the rig. Pure numbers in, pixels out: nothing here may touch the page or three.js. textures.js, the …
- [remember.js](../src/core/remember.js): What the page keeps from one visit to the next, in the browser's own store. A browser may refuse it (private windows; with cookies blocked even the name `localStorage` throws), and what lies there may be damaged.
- [renderer.js](../src/core/renderer.js): The renderer, how many pixels it draws at most, and in which order opaque things are painted. makeRenderer(app) is called once, by app.js, and makes app.renderer, tiled (one of Apple's chips), nearFirst and …
- [report.js](../src/core/report.js): The page times its own opening and tells the server it came from, which writes one line per visit into a file on its own disk (scripts/serve.py --reports FILE; a server without that keeps nothing).
- [roomprobes.js](../src/core/roomprobes.js): What the rooms mirror. Indoors, glossy surfaces (oven glass, faucet, counters, TV) used to reflect the forest outside, as if there were no walls.
- [sceneformat.js](../src/core/sceneformat.js): The numbers of the pictures the scene is drawn into. Four samples a pixel of four half-precision numbers are 32 bytes for every pixel, written and read again in every picture, and that was half of the time the scene …
- [scenery.js](../src/core/scenery.js): Environment: gravel campsite pad in a Montana pine forest with mountains.
- [seamcheck.js](../src/core/seamcheck.js): Seam / gap detector. With everything closed, cast a dense grid of parallel rays at a target from each side. A closed vehicle skin returns shallow first hits everywhere.
- [seenswitch.js](../src/core/seenswitch.js): Shown or hidden: every object says so when that changes, instead of 4,500 being asked in every picture. Has to be the first import of the page.
- [shadercost.js](../src/core/shadercost.js): Which part of the main shader is this device's graphics chip slow at? Called by measure.js at rest, once per version, only for a server that keeps the log.
- [shaderdata.js](../src/core/shaderdata.js): A small picture full of numbers that every lit surface reads: the lamps that are on, and the compartments. A shader may be handed only so many values: WebGL 2 promises 224, and many Android phones give no more.
- [sharp.js](../src/core/sharp.js): The still picture at the screen's full resolution. While you move, the picture is drawn with fewer pixels than the screen has (half as many each way on a phone, three quarters on a MacBook), because the chip has 16 …
- [shelf.js](../src/core/shelf.js): Fetches the finished shapes (made.js, scripts/shapes.mjs) in a thread of its own. index.html has started that thread already, before the program was there; if it could not, it starts here.
- [shelfworker.js](../src/core/shelfworker.js): made.js: fetches and unpacks the finished shapes beside the page's own thread, and sends them in the order they are asked for. They lie in some twenty files, each named after what is in it (scripts/shapes.mjs).
- [slim.js](../src/core/slim.js): The phone version on a diet. An iPhone closes a page that holds more than about a gigabyte ("a problem repeatedly occurred"); the full rig needed that and more.
- [smallcanvas.js](../src/core/smallcanvas.js): Phones paint their pictures small. The rig paints some 350 pictures of itself (labels, dials, prints, cloth), many of them 2048 pixels wide for things a few centimetres long.
- [stays.js](../src/core/stays.js): Gas struts and stays: everything that holds a lid or a sash up and slides while it moves. Each one says where its two ends are and what they sit on, so that a test can follow them over the whole movement …
- [still.js](../src/core/still.js): Resting. When nothing in the picture changes, the last picture stays on the screen and the graphics chip has nothing to do: a phone stays cool, a laptop quiet.
- [systems.js](../src/core/systems.js): RV systems simulation — the single source of truth for tanks, water, power, propane and climate. Appliance modules READ and CALL into this; the monitor panel and HUD display it. Ticked every frame from app.js.
- [textures.js](../src/core/textures.js): Procedural PBR texture sets generated on canvases at startup. Each generator fills per-pixel color (sRGB 0..255), height (0..1) and roughness (0..1); we derive normal maps from height. All sets tile.
- [threetext.js](../src/core/threetext.js): Changes to three.js's own shader text that hold for every material, made once when this file is loaded (lightshader.js imports it, before any shader is written).
- [tricks.js](../src/core/tricks.js): The small specialities of single materials: lap sealant, gauze, insect screen, brightwork, the underbody's light, car paint, window glass.
- [truckseat.js](../src/core/truckseat.js): Getting in and out of the truck on foot (key F, the button on phones): which door is near, its opening and shutting, and which seat you are in. Called by app.js; ui/touch.js asks for the door.
- [twosided.js](../src/core/twosided.js): See-through things with two sides (window panes, fan blades, clear covers) are drawn twice, first the far side, then the near one.
- [unpack.js](../src/core/unpack.js): The packed shapes of scripts/shapes.mjs, back into arrays, in a thread of its own (made.js). Every number is the one that was written down, bit for bit. numbers with a point.
- [viewmeter.js](../src/core/viewmeter.js): Exposure meter that looks at the picture, like a phone camera.
- [walker.js](../src/core/walker.js): Walking physics, free of three.js and the DOM so it can be tested on its own (tests/walker.test.mjs).
- [warmup.js](../src/core/warmup.js): The last step of loading, in small slices. Pictures, shapes and finished shaders only reach the graphics chip when they are first drawn.
- [weld.js](../src/core/weld.js): Shared corners. Most shapes arrive as loose triangles: every corner is stored, sent and worked out again for each triangle that touches it, up to six times.
- [zones.js](../src/core/zones.js): Where is a place: outdoors (0), in the camper (1) or in the truck's cab (2)? The rooms are boxes in the rig's own axes, cut to the camper's leaning, stepped and rounded shell, and everything that asks gets the answer …

### src/drive/

- [autopilot.js](../src/drive/autopilot.js): Lets the truck follow the road by itself: for riding along, and for the tests, which drive for miles this way.
- [crush.js](../src/drive/crush.js): How metal gives way. A cage of points runs through a body (truck, camper).
- [damage.js](../src/drive/damage.js): What a crash does to the rig. Every blow (a trunk: felling.js; the ground, when it lies over: vehicle.js) has a place, a direction and a strength. Near it the metal is bent for good, folds and all.
- [debris.js](../src/drive/debris.js): A part that has come off: a stiff box with a weight that falls, bounces, slides and comes to rest on the ground, and is pushed about by the truck. Plain arithmetic, no page.
- [drive.js](../src/drive/drive.js): Driving, as far as the page is concerned: takes what hands and feet do (keys, fingers, gamepad, the cab's own switches), lets the physics (vehicle.js) work it out, and puts truck, axles, wheels, steering wheel, …
- [felling.js](../src/drive/felling.js): Trees that are run into. A trunk holds up to the force its thickness can bear at the height of the bumper; beyond that it gives way.
- [ground.js](../src/drive/ground.js): What the tyres stand on, as vehicle.js asks for it: the drawn surface of road or land at a place, how it slopes, its grip, and the small unevenness nobody sees but everybody feels (which is not drawn.
- [loading.js](../src/drive/loading.js): Taking the camper off the truck and putting it back on, as one does it.
- [powertrain.js](../src/drive/powertrain.js): Engine, converter, ten gears, transfer case, differentials and brakes: from the pedals to a torque on each wheel. No page, no three. vehicle.js calls `step` a few hundred times a second.
- [spec.js](../src/drive/spec.js): The truck and the camper as numbers for the physics (vehicle.js, powertrain.js). Pure data, in the rig's own axes: +x forward, +y up, +z to the passenger's side, origin on the ground under the rear axle.
- [tyre.js](../src/drive/tyre.js): One tyre's grip: how hard it pushes along and across the road for how it slips (Pacejka's magic formula, both directions shared out by the slip's direction), and how long it takes to build that up. No page, no three.
- [vehicle.js](../src/drive/vehicle.js): The truck as a machine that moves: a body on springs, two solid axles under it that rise and tilt, six tyres with their own grip, and the powertrain. The camper is part of the body while it is tied down.

### src/drive/world/

- [beams.js](../src/drive/world/beams.js): After dark: every lamp that burns on the outside of the rig lights the road, the trees and the dust (light.js, wLamps). The rig's own lamps are three's lights and reach only what the rig is made of.
- [bits.js](../src/drive/world/bits.js): Small broken stuff of a crash: glass, lamp and paint chips. They fly, tumble, and lie where they fall for a while.
- [cover.js](../src/drive/world/cover.js): What grows and lies beside the road close by: bunch grass, green grass, low brush, weeds in flower, and stones that the grader has pushed aside.
- [forest.js](../src/drive/world/forest.js): The woods: every tree stands where the aerial photo shows a crown. Far off it is a picture that turns toward the eye and shows the side one would see; within 45 m a real one with boughs takes its place.
- [land.js](../src/drive/world/land.js): The shape of the land: squares of heights in four sizes, unpacked (scripts/world/build.mjs packs them), asked for heights, and turned into triangles without a gap where a fine square meets a coarse one. Numbers only.
- [light.js](../src/drive/world/light.js): The light out on the road, one text for all of its shaders (land, roads, trees, grass): sun with the rig's own shadow and the trees', sky from above and ground from below, the dark under the rig, haze with the distance.
- [roadmesh.js](../src/drive/world/roadmesh.js): The roads as one sees them: a strip along each, a little higher than the land, that frays out into its verge.
- [roads.js](../src/drive/world/roads.js): The roads as lines of points 2 m apart, and what lies on them. Numbers only: used by the page, by the physics and by tests.
- [stars.js](../src/drive/world/stars.js): The night over Skyland Road: the real stars (scripts/world/stars.mjs), each in its place, brightness and colour as one sees them from 48° north on a night in the middle of July, and the Milky Way.
- [terrain.js](../src/drive/world/terrain.js): Draws the land (land.js): one mesh a square, all with the same flat grid of corners and their own heights. Its colour from afar is the aerial photo.
- [trail.js](../src/drive/world/trail.js): What the truck leaves behind: dust that boils up behind the wheels on gravel and earth, hangs in the air, drifts and thins out; and the tracks of its six tyres in loose ground, with skid marks on asphalt.
- [treeshape.js](../src/drive/world/treeshape.js): The trees along the road, as shapes: a trunk and boughs hung round it, each a bent card that carries the picture of a whole bough (scripts/world/trees.page.js lays it out of hundreds of twigs).
- [world.js](../src/drive/world/world.js): The world one drives through: Skyland Road and US 2 at Marias Pass, as scripts/world makes it. It is loaded when somebody sets off, not before.

### src/truck/

- [aperture.js](../src/truck/aperture.js): Door openings: what you see of the body with a door open (photos 5490, 5491, 7874).
- [badges.js](../src/truck/badges.js): Badges and trim with lettering, all real relief traced from photos: fender vent with F-350 and LARIAT (9458 square-on, 0230, 2772, 1957, 6271), 6.7L POWER STROKE TURBO DIESEL on the front doors (5484 rectified, …
- [bed-inside.js](../src/truck/bed-inside.js): The inside of the 8' bed, which only shows when the camper is off. No photo of this truck shows it.
- [bedside.js](../src/truck/bedside.js): The DRW bed side as ONE sculpted skin (6810, 9458, 7811, 9575, 6070, 0232). The plain side carries the doors' lines at the same height: a hairline crease, a facet under it, a second crease near the bottom (dims.bedS).
- [bins.js](../src/truck/bins.js): Storage you can actually look into: centre console (photos 5488, 5490, 7874, 7875, 5806) and glovebox. Console: tan box with a hollow, lined bin under a hinged armrest (tan top and nose, black cheeks).
- [body-bed.js](../src/truck/body-bed.js): 8' bed with DRW fender flares and tail lamps; the rear bumper is in rear-bumper.js, the fuel door in fuel-door.js. Tailgate is off (camper installed); the camper basement occupies the bed.
- [body-cab.js](../src/truck/body-cab.js): Crew cab: doors (open, power windows), greenhouse, windshield, roof with clearance lights, cab back wall + sliding rear window, tow mirrors.
- [body-front.js](../src/truck/body-front.js): Front clip: fenders, hood (opens), grille, headlights, front bumper, badges.
- [cab-shape.js](../src/truck/cab-shape.js): The cab's surfaces as functions, no meshes: the painted shell from the door shut lines over roof rail, pillars and rounded rear corners to the back, the roof between the ditches, the windshield with its joint, and …
- [cabin-keys.js](../src/truck/cabin-keys.js): The keys and knobs of the cab do what the real ones do: each is a control of its own over the state in cabin-state.js, with the lamps that 0119 and 7875 show, the blower's rush out of the vents, the horn and the …
- [cabin-state.js](../src/truck/cabin-state.js): What the keys of the dash work, without anything drawn: climate, four-wheel drive, drive mode, trailer brake gain, dimmer, sound. The rules are those of Ford's 2025 owner's manual (automatic climate p.
- [camera-monitor.js](../src/truck/camera-monitor.js): The little monitor of the camper's backup camera: it lies in the console across the front cup, its antenna on the cross bar, its cord looped up in the media bin and plugged into the 12 V outlet, whose cover stands …
- [chassis.js](../src/truck/chassis.js): Underbody: frame, axles, springs, driveline, tank, spare (underbody.js), exhaust (exhaust.js), power running boards (animated), mud flaps (mudflaps.js), Torklift tie-downs with their FastGun turnbuckles reaching up …
- [console-flank.js](../src/truck/console-flank.js): The centre console's two flanks (7874, 7875 passenger side; 5490, 5491 driver's side; 5488 their rear end), each of three pieces like the real one.
- [console-rear.js](../src/truck/console-rear.js): The back of the centre console as the rear seats see it. No photo of the owner shows it: built after the drawing on p. 32 of Ford's 2025 owner's manual (and p. 169, 172.
- [controls.js](../src/truck/controls.js): Truck controls + engine model. Registers every interactable (HUD groups 'Truck' and 'Truck Lights'), drives actuators, runs the 6.7L engine state machine (off → acc → cranking → running → stopping) and feeds the …
- [cowl.js](../src/truck/cowl.js): Cowl: the moulded matte panel between the hood's bowed rear edge and the glass.
- [dash-band.js](../src/truck/dash-band.js): The brushed band. Its section is a list of ten points [d, c] (d = outward from the front inner crease).
- [dash-end.js](../src/truck/dash-end.js): The dash's two ends, seen with a front door open (7874 passenger side; 5490, 5491 driver's side): beside the flank of the knee panel (dash-low.js) sits a separate tan piece from the pad down to the panel's foot, with …
- [dash-icons.js](../src/truck/dash-icons.js): Legends printed on the dash and wheel keys, drawn as strokes in a 100-wide box centred on the label (0119 shows them lit at night, 5490 and 5488 by day). Each is drawn twice, as print and as light.
- [dash-kit.js](../src/truck/dash-kit.js): Shared pieces of the instrument panel: materials, the label atlas, lofted skins, knobs and vents. Dash parts are authored in a face frame: a = right, b = up the face, c = toward the seats.
- [dash-low.js](../src/truck/dash-low.js): Tan knee panels under the brushed band and the glovebox (7874, 7875, 5490, 5806). Both sides share one section.
- [dash-top.js](../src/truck/dash-top.js): Top of the instrument panel (0111, 7664, 1527, 7875, 7874, 5490), in clean separate mouldings that meet in real joints.
- [dash-wheel.js](../src/truck/dash-wheel.js): Steering wheel, column shroud, column shifter and turn stalk (photos 5490, 7664, 1524, 5488, 7874, 7875, 5806). Wheel frame: x right, y up, z toward the driver, z = 0 in the middle of the rim.
- [dash.js](../src/truck/dash.js): 2025 Super Duty Lariat instrument panel, from photos 7875, 7874, 5806, 5490, 5488, 7664, 1524, 1527, 0119 and 0111. Sizes and places were triangulated from those photos (docs/photo-cameras.json), most of them to 2 or …
- [dims.js](../src/truck/dims.js): F-350 DRW crew-cab dimensions (meters, world frame). Everything visible in the side silhouette comes from TRUCK in layout.js, which the coordinator traced from Ford's orthographic line drawing (IMG_5419).
- [door-mats.js](../src/truck/door-mats.js): Materials of the door panels, drawn at start: stitching, gloss wood, perforated metal (5488, 5490, 5491, 7875). Console, headliner and the door openings use some of them too.
- [door-switches.js](../src/truck/door-switches.js): The switches of a door panel: window rockers, the mirror control and the key that telescopes the mirrors, seat memory and locks, on the bridge's deck and on the climbing part ahead of it (5490, 5491, 1524).
- [doorpanel.js](../src/truck/doorpanel.js): Inner door panels, one moulded assembly per door. Outlines and heights are MEASURED: photos 5488, 5490, 5491, 7874 and 7875 were solved together (camera poses and panel points at once; scale from the window line in …
- [engine-bay-bits.js](../src/truck/engine-bay-bits.js): Small parts that come up all over the engine bay: bolts, clamps, plugs, hoses with lettering, taped looms, caps, printed labels.
- [engine-bay-engine.js](../src/truck/engine-bay-engine.js): Engine bay, middle: the castings of the 6.7 L Power Stroke that show from above, its exhaust gas recirculation, exhaust pipes, crossover and turbo, and the hoses that cross it. All as the reference photo shows them.
- [engine-bay-front.js](../src/truck/engine-bay-front.js): Engine bay, front and driver side: coolant bottle with its black shield and pressure cap, radiator hose, fan shroud, the panel up to the grille; brake booster, reservoirs, charge pipe and its hoses.
- [engine-bay-kit.js](../src/truck/engine-bay-kit.js): Tools for the engine bay (engine-bay*.js): placing parts by the owner's reference photo, shapes with soft edges, castings grown from distance fields, and the darkness between the parts.
- [engine-bay-mats.js](../src/truck/engine-bay-mats.js): Surfaces and printing of the engine bay. Every material has the same three pictures (colour, relief, gloss) and the same shader, so the whole bay costs one shader program.
- [engine-bay-pass.js](../src/truck/engine-bay-pass.js): Engine bay, passenger side, as the reference photo shows it: battery with its jacket, hold-down and cables, the grey ribbed cover and the connectors behind it, painted inner fender, air filter box with mass-air …
- [engine-bay.js](../src/truck/engine-bay.js): Under the hood: 6.7L High Output Power Stroke of a 2025 Super Duty. Laid out from the owner's reference photo (_assets/ref_engine_bay_2025.png), taken from the front passenger corner toward the driver's side of the …
- [engine-internals-castings.js](../src/truck/engine-internals-castings.js): The standing parts of the 6.7 L Power Stroke: block, main caps, heads, gaskets, covers, pans, turbocharger housings, manifolds, fuel rails. Shapes and proportions from the drawings in Ford's 6.7 L book of 2023 (pages …
- [engine-internals-kit.js](../src/truck/engine-internals-kit.js): Tools for engine-internals.js: shapes are written straight into one buffer per material, in millimetres, so that a whole engine is built in well under a second and takes little memory.
- [engine-internals-motion.js](../src/truck/engine-internals-motion.js): How the 6.7 L Power Stroke moves: plain numbers in millimetres and radians, no three.js, so that tests/engine.test.mjs can check it by itself.
- [engine-internals-moving.js](../src/truck/engine-internals-moving.js): The moving parts of the 6.7 L Power Stroke. Crank, camshaft, gears, pulley and turbine shaft are built on their own axis (x), everything that comes in eights, sixteens or thirty-twos is built once and drawn at many …
- [engine-internals.js](../src/truck/engine-internals.js): The inside of the engine, for Explode (user: "when i do explode i want to see the crank, the piston, the cams, etc"): the 6.7 L Power Stroke in its true parts, at its true place and size in the truck.
- [exhaust.js](../src/truck/exhaust.js): Diesel exhaust seen from low behind: particulate filter and SCR/muffler can ahead of the axle, one pipe over the axle, a split behind it and two side-exit tips on the passenger side (0232, 6070, 5546, 5911).
- [fender.js](../src/truck/fender.js): The front fender's cross-section (right side) as plain numbers: body-front.js skins it and sets the vent on it. Read off the reflections in 9458, 1957, 2772 and 9575: beside the door it is the door's own section.
- [footwell.js](../src/truck/footwell.js): The two front footwells: carpet over floor, tunnel side, toe board and side wall in one skin, the all-weather liners on it, the covers under the dash.
- [ford-oval.js](../src/truck/ford-oval.js): The Ford oval, the same everywhere on the truck: blue field, one pale line inside its edge, the script in silver. Lettering and proportions are traced from the owner's picture of the badge (message 668).
- [front-bumper.js](../src/truck/front-bumper.js): Front bumper of the 2023+ Super Duty Lariat, traced on 9575, 9458, 2772 and 6271 (how: front-face.js).
- [front-face.js](../src/truck/front-face.js): 2023+ Super Duty Lariat front. Every outline below was read off photo 9575 through a camera solved together with 2772 and 6271 (left/right symmetric points in 9575, the same points again in the other two), so z and y …
- [front-kit.js](../src/truck/front-kit.js): Shared by grille, headlamps and front bumper (front-face.js, front-lamps.js, front-bumper.js).
- [front-lamps.js](../src/truck/front-lamps.js): Headlamps of the 2023+ Super Duty Lariat, traced on 9575, 2772 and 6271 (how: front-face.js).
- [fuel-door.js](../src/truck/fuel-door.js): Fuel door in the driver's bed side and what lies behind it. The door itself: 6810 and 5683 (26 x 21 cm, its middle at 1.01 m, almost flush, hinged in front). No photo of this truck shows it open.
- [hood-under.js](../src/truck/hood-under.js): The hood from below, as it is on a 2023 to 2026 Super Duty: inner panel in body colour with its stamped channels, a black felt blanket with the Ford oval pressed into it and ten clips, the wire striker over its …
- [hood.js](../src/truck/hood.js): Hood: crowned middle, one soft slope down to a shelf beside it (7 cm over 7 cm amidships, 4 cm at the nose), long stamped grooves, upright nose with SUPER DUTY letters and a folded chin that drops between the lamps …
- [index.js](../src/truck/index.js): 2025 Ford F-350 Super Duty DRW Crew Cab Lariat 4x4 — 6.7L HO Power Stroke. Orchestrates exterior, chassis, wheels, interior, lighting, controls and the diesel engine sound. Everything is parented under app.root (the …
- [interior.js](../src/truck/interior.js): Lariat interior: two-tone dash (black upper / tan lower) with SUPER DUTY trim bar, 12" cluster + 12" SYNC screen (live canvases, see screens.js), HUD, steering wheel/column/stalks, center stack (4 chrome knobs), …
- [lighting.js](../src/truck/lighting.js): Truck exterior/interior lighting: fixtures, headlight switch logic, turn signals/hazards, brake/reverse, and the 7-pin harness to the camper (app.vehicleLights + ext.markers). 7 real lights.
- [loft.js](../src/truck/loft.js): Lofting tools for sculpted body panels: sweep a cross-section (in the Y-Z plane) along X, producing a smooth skinned surface with optional per-face material groups.
- [mats.js](../src/truck/mats.js): Truck-local materials and canvas decals (badges, lettering, grille mesh).
- [merge.js](../src/truck/merge.js): Draw-call reduction: merge static truck meshes that share a material. The truck is split into "domains".
- [mould.js](../src/truck/mould.js): Moulded skins whose edges lie exactly on their outline. sculpt.js cuts a regular grid along the outline and lays the rolled edge over the cut.
- [mudflaps.js](../src/truck/mudflaps.js): Four moulded rubber mud flaps, one behind each wheel. Rear: 0232 (square on) and 1957; front: 5484, 0230, 9458.
- [overhead.js](../src/truck/overhead.js): Everything above the front seats: headliner with the visors let into it, overhead console, sensor cover behind the glass and the mirror on its foot.
- [rear-bumper.js](../src/truck/rear-bumper.js): Rear bumper of the 2025 Super Duty dually, traced on 5911 (square on from behind), 6070 (passenger corner) and 6810 (side), checked on 0232, 2824, 5683 and 9458.
- [rear-wall.js](../src/truck/rear-wall.js): The cab's rear wall from inside: trim over the sheet metal, drawn in round the rear window by a soft lip that ends on the glass's black border, whose two bars stand between the panes.
- [running-gear.js](../src/truck/running-gear.js): What moves under the truck: both axles, the wheels on them, the springs, shocks, shafts and steering links between axle and frame. The parts themselves are built in underbody.js and wheels.js, in the rig's own …
- [screens.js](../src/truck/screens.js): Live canvas screens: 12" digital cluster, 12" SYNC 4 touchscreen and the head-up display. They read engine state from app.devices.truck.
- [sculpt.js](../src/truck/sculpt.js): Sculpting tools for moulded interior parts. Everything is authored as (x, y, n): x forward, y up, n = how far the surface stands off its base plane toward the cabin.
- [seat-kit.js](../src/truck/seat-kit.js): Sewn leather for the seats (seats.js): a base body, the panels that lie on it, threads along the seams, the shell behind.
- [seats.js](../src/truck/seats.js): Lariat seats: black + tan two-tone leather, modelled from photos 5488, 5490, 5491 and 7874; sizes and places measured with the cameras of 5488, 5490 and 7874. Seen there, and built.
- [tiedowns.js](../src/truck/tiedowns.js): Torklift frame-mounted tie-downs and FastGun turnbuckles, all four corners. Camper end (3061, 5683, 9458): a steel tab under the wing with a hole in it, and a stainless J-hook through the hole. Below it the FastGun.
- [tow-mirror.js](../src/truck/tow-mirror.js): PowerScope tow mirrors (6271, 9575, 7811, 9458, 2772, 5490, 7875). Two brackets leave a foot on the door's black sail. Each one is a chunky angular sleeve with an inset cover plate, and a slimmer tube slides out of it.
- [underbody.js](../src/truck/underbody.js): What sits under the bed and behind the wheels: wheel housings, frame, axles, springs, shocks, driveline, tank, spare. From the photos.
- [wheels.js](../src/truck/wheels.js): Wheels: Michelin LTX LT245/75R17 tires on 17" polished-aluminum DRW wheels. Front singles (thick forged cone, chrome drum and hub ring in one), rear duals (outer: deep bowl + round chrome cap; inner: reversed).

### src/truck/tools/

- [audiotest.mjs](../src/truck/tools/audiotest.mjs): Headless check of the diesel voice (worklet or ?dieselFallback): levels per state.
- [truckshot.mjs](../src/truck/tools/truckshot.mjs): Truck-builder verification harness (not part of the app bundle). jobs: [{ out, pos:[x,y,z], target:[x,y,z], fov, time, w, h, eval }]

### src/ui/

- [drag-scroll.js](../src/ui/drag-scroll.js): Drag a sideways strip with the mouse as you would with a finger: grab anywhere, also on its buttons, pull, and let it glide. A press that moves less than 6 px is still a click.
- [drive-panel.js](../src/ui/drive-panel.js): What a driver needs over the picture: speed, gear, engine, how far the rig leans and dips; buttons for gears, view, autopilot and the way back; on touch screens a steering strip and two pedals.
- [hud.js](../src/ui/hud.js): The buttons and lists over the picture. buildHUD(app) is called once, by main.js (?nohud: not at all); every function below it looks after one of them.
- [new-build.js](../src/ui/new-build.js): Keeps an open page honest about builds: when a newer one is on the server, the build line turns into a "reload" button.
- [scroll-fades.js](../src/ui/scroll-fades.js): Scroll-edge fades, the same rule as pycatalog's webapp (js/scroll-fades.js + css/fades.css): a mask dissolves the content itself at an edge, only while there is more past that edge.
- [touch.js](../src/ui/touch.js): Touch controls (phones / tablets).

## Tools (`scripts/`)

### scripts/

- [alias.mjs](../scripts/alias.mjs): Finds dotted, dashed and sparkling lines whatever causes them: every view is drawn as the app draws it and once more 16 times finer.
- [aocheck.mjs](../scripts/aocheck.mjs): Are the corner shadows right, and what do they cost? For changes to core/ao.js. The search looks along a few directions, others from pixel to pixel, so it has a grain, which the smoothing has to take out.
- [bayclash.mjs](../scripts/bayclash.mjs): Which parts of the engine bay run through each other, and which hoses end in the air. Every part is filled with columns of 3 mm and the columns are compared.
- [bentmetal.mjs](../scripts/bentmetal.mjs): Does a crash show? Draws the same moment twice, with the chip bending the metal and without, from ahead of the truck, and counts the pixels that differ. Runs in the page, after a crash: tests/road.test.mjs and …
- [buildprof.mjs](../scripts/buildprof.mjs): Where does the time go that the page itself spends before it opens? Compares builds that are being served, taking turns, so that a busy or slow computer hurts all alike.
- [corrections.py](../scripts/corrections.py): Keep docs/CORRECTIONS.md up to date: add rows, change statuses, recount every number from the rows.
- [diagrams.mjs](../scripts/diagrams.mjs): Block diagrams for docs/OVERVIEW.md → docs/diagrams/*.svg (committed; the about page shows them too). node scripts/diagrams.mjs
- [dots.py](../scripts/dots.py): Find sparkling joints: tiny bright specks on dark surroundings in rendered stills (dotted edges, pinholes, slivers).
- [drawstates.mjs](../scripts/drawstates.mjs): In which drawing states is each shader program used? Apple's chips (Metal) finish a program once more for every kind of picture it draws into (formats, samples), every blending, colour mask and layout of the corners, …
- [effort.py](../scripts/effort.py): How much work went into this project, counted from the session records and git: tokens, tool calls, hours, code.
- [fetch_assets.sh](../scripts/fetch_assets.sh): Download the photographic environment assets (all CC0, from Poly Haven): Files land in public/env and public/tex (gitignored). Safe to re-run; skips existing files.
- [files.mjs](../scripts/files.mjs): What is where: writes docs/FILES.md, one line for every file of src/, scripts/ and tests/, taken from the first comment of the file itself, so the list cannot say something else than the code.
- [frameprofile.mjs](../scripts/frameprofile.mjs): Where does the time of a picture go? Processor and graphics chip, step by step, at the picture size of the owner's MacBook (1440 × 806, 1.5 pixels each way).
- [frametime.mjs](../scripts/frametime.mjs): What does a frame cost? Guards against getting slower. Per view.
- [geohash.mjs](../scripts/geohash.mjs): Is the rig still the same, bit for bit? For changes that may only make the building of it faster.
- [glsl-shrink.mjs](../scripts/glsl-shrink.mjs): A shader without the parts that do nothing: comments, branches that are switched off, macros and functions nobody uses. What is left means exactly the same; three.js sends about 100 kB per program, of which a quarter …
- [heldarrays.mjs](../scripts/heldarrays.mjs): which arrays the page keeps, and who holds them: node scripts/heldarrays.mjs URL [--pc] : heap snapshot, every array buffer over 300 kB with its shortest way back to a named owner
- [invalid.mjs](../scripts/invalid.mjs): Invalid pixels. A shader that takes the root or a power of a negative number, or divides by nothing, gives a pixel that is no number. The picture's last steps filter those out, so nobody sees one.
- [leaks.mjs](../scripts/leaks.mjs): Finds hairline gaps in the camper's shell: places where the inside can be seen from outside (so daylight and sun can get in there).
- [lib.mjs](../scripts/lib.mjs): What nearly every script here begins with: Chrome on the real graphics chip, and the page to look at, from the sources or as a finished build. (release-check.mjs keeps its own.
- [limits.mjs](../scripts/limits.mjs): Will the shaders run on every phone? WebGL 2 only promises 224 values (vec4) per fragment shader, 256 per vertex shader, 16 pictures and 15 varyings.
- [loadtime.mjs](../scripts/loadtime.mjs): How long does a first visit take, at several link speeds, on a phone and on a computer? DIR is a finished build (default dist/). It is served by scripts/serve.py on a private port, the link is slowed down on the way …
- [lossless.mjs](../scripts/lossless.mjs): Proof that the shortcuts change nothing: draws the same frame with each of them on and off and compares the two pictures pixel by pixel.
- [madecost.mjs](../scripts/madecost.mjs): What would it bring to have a shape ready-made (src/core/made.js)? Per function: calls, time saved, size. Worth it is what takes long and is small.
- [match.mjs](../scripts/match.mjs): The simulator seen through the camera of a reference photo, so the two can be laid side by side.
- [messages.py](../scripts/messages.py): List every message the owner has sent in this project's Claude sessions, oldest first (for docs/CORRECTIONS.md).
- [opening.mjs](../scripts/opening.mjs): What every picture does in the first 25 seconds after the page has opened, while somebody looks about: script time, draws, data sent, shaders linked, results waited for.
- [pack.mjs](../scripts/pack.mjs): Smaller downloads, same numbers. Makes from the original files (which stay, for the bake and for repacking) what the page really loads: Run after scripts/fetch_assets.sh and after a bake (both do it themselves).
- [pipelines.mjs](../scripts/pipelines.mjs): node scripts/pipelines.mjs URL [pc|phone] : how many finished shaders (Metal "pipelines") Apple's chips have to build, and when.
- [publish.sh](../scripts/publish.sh): The only way a build goes live. Builds the committed state of a branch in a clean copy, writes the ready-made shapes and the list of shader programs, and lets scripts/release-check.mjs look at exactly those files, as …
- [release-check.mjs](../scripts/release-check.mjs): Nothing is published that has not passed this. It looks at a finished build the way a visitor gets it (served by scripts/serve.py, with everything that only a build has.
- [seams.mjs](../scripts/seams.mjs): Seam / gap check (everything closed). Usage: Exit code 1 if any seams/holes are found. Fix until it reports 0.
- [serve.py](../scripts/serve.py): Static server for the built app with correct caching.
- [shaders.mjs](../scripts/shaders.mjs): Writes down the shader programs of a finished build, for a computer and a phone, so the page can compile them early (src/core/preheat.js).
- [shapes.mjs](../scripts/shapes.mjs): Writes down the shapes a finished build computes (src/core/made.js), for a computer and a phone, so the page finds them ready.
- [shot.mjs](../scripts/shot.mjs): Headless screenshots for visual verification. Spec: view[:timeOfDay[:id+id+…]] — ids are interactables to activate (in order) before the shot. Custom camera.
- [sundots.mjs](../scripts/sundots.mjs): Searches the whole rig for one fault: single pixels along edges that catch the sun although the surface is in shade (bright dots and dashes). Every view is drawn twice, with the sun and without it.
- [touch.mjs](../scripts/touch.mjs): Finds what floats, and what stands inside something else, over the whole rig ("tv is floating, there is no gap in reality of course", user, 2026-12-24).
- [towel.py](../scripts/towel.py): The print on the towel in the wet bath, as outlines (src/camper/interior/bath/towel.data.js).

### scripts/cloth/

- [duvet.mjs](../scripts/cloth/duvet.mjs): Cloth simulation of the rumpled duvet (IMG_3085, 3088, 3083). Run offline: node scripts/cloth/duvet.mjs [preview.ppm] Drops an oversized cover on the mattress, drags it around by a few pinches the way a sleeper does, …

### scripts/gi/

- [bake.mjs](../scripts/gi/bake.mjs): Bake global illumination for the current rig → public/gi/gi.{json,bin} 1. loads the app headless and dumps world-space triangles, average albedos, glass tint, lamps 2. compiles and runs tracer.c 3.
- [stats.mjs](../scripts/gi/stats.mjs): Quick look at a bake: mean / max irradiance per volume and basis. node scripts/gi/stats.mjs [x,y,z ...]
- [tracer.c](../scripts/gi/tracer.c): Diffuse global-illumination baker: path-traces irradiance volumes for the rig.

### scripts/tex/

- [dome.mjs](../scripts/tex/dome.mjs): 8K backdrop for the photo dome: HDR → 8-bit, sRGB curve over 0…RANGE (the sun disc clips; lighting still uses the 4K HDR).
- [gen.mjs](../scripts/tex/gen.mjs): Offline surface textures for the camper interior, simulated at real scale from close-up photos. Every set tiles. Grain runs along u. Sizes are metres per tile; core/surfaces.js uses the same numbers.
- [ground1k.py](../scripts/tex/ground1k.py): 1k WebP copies of the 2k ground photos in public/tex, for phones (src/core/photoenv.js). Run after scripts/fetch_assets.sh.

### scripts/touch/

- [allowed.mjs](../scripts/touch/allowed.mjs): What may hang free, and why. Everything else that touches nothing is a fault (tests/touch.test.mjs).
- [core.mjs](../scripts/touch/core.mjs): What touches what, by real triangles (scripts/touch.mjs, tests/touch.test.mjs). A mesh falls apart into islands.
- [dump.mjs](../scripts/touch/dump.mjs): All finished shapes of the rig into one file, for scripts/touch.mjs and tests/touch.test.mjs.
- [fight.mjs](../scripts/touch/fight.mjs): Surfaces that fight: two different materials in one plane, facing the same way, one over the other, nothing in front of them. Which of the two is drawn is up to rounding, pixel by pixel.
- [find.mjs](../scripts/touch/find.mjs): What floats and what stands inside something else, in a dump of the rig (dump.mjs).
- [rig.mjs](../scripts/touch/rig.mjs): The rig of a dump (dump.mjs) as islands of triangles in the rig's frame, and which of them hang together (scripts/touch.mjs, tests/touch.test.mjs).
- [see.mjs](../scripts/touch/see.mjs): Who can see it? Rays from every place where a visitor can stand, sit or lie, and from the outside view that turns round the rig, to a part.
- [sheet.mjs](../scripts/touch/sheet.mjs): Pictures of findings, each from where a visitor would see it best, on one sheet (scripts/touch.mjs look): judging is done with the eyes, the numbers only say where to look.
- [turned.mjs](../scripts/touch/turned.mjs): Parts turned inside out: a surface that is drawn from one side only, whose back somebody sees while nobody can see its front. Such a part is simply missing in the picture.

### scripts/world/

- [build.mjs](../scripts/world/build.mjs): Makes the road's world out of the fetched maps (fetch.mjs): public/world, which the page loads when somebody drives off.
- [fetch.mjs](../scripts/world/fetch.mjs): Downloads what the road's world is made from: the road itself (OpenStreetMap, ODbL), heights (USGS 3DEP) and aerial photos with their infrared band (USGS NAIP), both public domain.
- [geo.mjs](../scripts/world/geo.mjs): The road's map: latitude and longitude to metres (UTM, GRS80), the road from OpenStreetMap as one line, and how its pictures and heights are cut into tiles. Used by fetch.mjs and build.mjs.
- [sky.mjs](../scripts/world/sky.mjs): The day's sky over the road (Poly Haven "kloofendal_48d_partly_cloudy_puresky", CC0): public/world/sky.webp (an 8-bit picture over 0…6, as the forest's), sky.hi (the exact pixels brighter than that, from the 2K …
- [stars.mjs](../scripts/world/stars.mjs): The stars one sees with the naked eye, for the nights on Skyland Road: from the Bright Star Catalogue, 5th edition (Hoffleit and Warren, 1991; free of rights), as Harvard's observatory hands it out.
- [surfaces.sh](../scripts/world/surfaces.sh): The close-up surfaces of the road's world (Poly Haven, CC0): asphalt, gravel, grass, rock, forest floor, 1K each, colour and relief side by side as .webp in public/world.
- [trees.mjs](../scripts/world/trees.mjs): Pictures for the plants along the road, made once: the twigs near trees carry, and every kind of tree photographed from eight sides for those further off (colour with outline, and which way each spot faces), all with …
- [trees.page.js](../scripts/world/trees.page.js): The part of trees.mjs that runs in Chrome. Lays whole boughs out of hundreds of photographed twigs, draws every kind of tree from eight sides with them, and paints the plants of the ground.

## Tests (`tests/`)

- [attempt.test.mjs](../tests/attempt.test.mjs): Which version a device gets when the page opens, dies or is given up on (core/attempt.js), played through without a browser.
- [awning.test.mjs](../tests/awning.test.mjs): The awnings in numbers, from shut to all the way out: arms, joints and struts stay under (or beside) the cloth, nothing goes through the wall, the ladder, the entry door or the lamps, and the cloth reaches from the …
- [black-frames.test.mjs](../tests/black-frames.test.mjs): The picture must never flash black: not while the resolution adapts, not on a window resize, not while looking around (a NaN/overflow pixel smeared by bloom did that once too).
- [cabin.test.mjs](../tests/cabin.test.mjs): The cab inside, built in plain node (no browser, 5 s). Nothing of it may stand out of the cab: a ledge in the knee panel once began 0.2 mm beside the opening it follows and got a corner 9 m up, a tan pole through …
- [clearance.mjs](../tests/clearance.mjs): Truck against camper, by their real triangles: runs in the page (tests/clearance.test.mjs hands it over).
- [clearance.test.mjs](../tests/clearance.test.mjs): The truck and the camper are two bodies: no part of one may stand in the other, and behind the bed there is a small gap from the wing down to the box's lower edge, on both sides ("obv the two cant occupy the same …
- [comments.test.mjs](../tests/comments.test.mjs): Lines here are long and end in a comment. Three times a statement was added behind that comment, or the comment into the middle of the line, and silently stopped existing.
- [doorseams.mjs](../tests/doorseams.mjs): The seams of the truck's door panels, by numbers (tests/doorseams.test.mjs). Everything happens in plain node.
- [doorseams.test.mjs](../tests/doorseams.test.mjs): Borders between the parts of the door panels are clean: no part comes through its neighbour at a flat angle (it shows as a row of small triangles and teeth), nothing can be looked through, no surface is bent more …
- [driving.test.mjs](../tests/driving.test.mjs): The physics of driving, crashing and taking the camper off, as plain numbers (no browser). What is held to.
- [engine.test.mjs](../tests/engine.test.mjs): The inside of the engine that Explode shows (src/truck/engine-internals*.js): it must move like the real one, cost nothing while Explode is shut, and leave no trace when it closes.
- [evening.test.mjs](../tests/evening.test.mjs): Every hour of the evening must give usable light. A NaN in the sky shader once turned the ambient light, the exposure and then the whole picture black at one particular sun angle, until reload.
- [exposure.test.mjs](../tests/exposure.test.mjs): Walking in from outside must not go through a black picture: the exposure has to open up as the dark doorway fills the view, not at an invisible line inside the door. Ordinary outdoor views keep their exposure.
- [fake-page.mjs](../tests/fake-page.mjs): Enough of a browser page for plain node to build parts of the rig: a canvas that draws nothing but remembers where its strokes go (`canvas.ink`: [x, y, half the line's width]) and the outlines of what is filled …
- [files.test.mjs](../tests/files.test.mjs): docs/FILES.md says for every file what it does. It is made from the files' own first comments; a new, renamed or gone file, or one without such a comment, shows up here.
- [geomfast.test.mjs](../tests/geomfast.test.mjs): src/core/geomfast.js gives what three.js gives, bit for bit. No browser needed.
- [governor.test.mjs](../tests/governor.test.mjs): The governor against made-up graphics chips: a picture takes `own` seconds of the processor and the shapes, and `px` seconds of the pixels at full size; `light` halves the pixels' part.
- [heki.test.mjs](../tests/heki.test.mjs): The skylight's bow (src/camper/exterior/heki-motion.js): it rests on a knob, drops under it, and arms that keep their length push the lid up while the pegs run in their guide. In plain numbers, without a browser.
- [highlight.test.mjs](../tests/highlight.test.mjs): The highlight round the part one points at borrows the parts for a moment (batch.js, single()). It has to give every one of them back as it was.
- [inside.test.mjs](../tests/inside.test.mjs): No part is inside out. A closed piece whose triangles are wound the wrong way shows its far inner wall instead of its skin.
- [intrusions.test.mjs](../tests/intrusions.test.mjs): Nothing that belongs outside (compartment boxes, tanks, hardware) may poke into the living space, and nothing from the living space may poke out through the shell.
- [joints.test.mjs](../tests/joints.test.mjs): The fronts along the aisle are closed: boards that touch in reality touch here too.
- [keys.test.mjs](../tests/keys.test.mjs): V and Esc with real key presses: V only frees or takes the mouse; it never moves you or turns your head (user, 2026-12-23).
- [labels.test.mjs](../tests/labels.test.mjs): Every small lettering of the cab can be read whole. The B&O on the door grilles was a flat label over a domed strip: half of it lay under the metal, "B&" and an arc were left (user, 2026-12-24). So.
- [lamps.test.mjs](../tests/lamps.test.mjs): Ceiling lamps cast shadows from one shared depth map (core/lampshadows.js). Two things went wrong while building it.
- [moving.test.mjs](../tests/moving.test.mjs): Parts whose shape changes while they move (cloth, cables, gliders, flames) must be drawn with the shape they have now. Two steps after building work with copies: weld.js puts new lists of corners in place of the old, …
- [names.test.mjs](../tests/names.test.mjs): Parts find what belongs to others by a name in quotes; a letter wrong, or a name that has gone, only shows when that line is reached, and `mat()` then takes a whole part of the rig down.
- [node-hooks.mjs](../tests/node-hooks.mjs): For tests that take modules of the page into plain node: `file.js?worker&inline` is Vite's way to a worker, node gets a stand-in that does nothing.
- [openings-in.test.mjs](../tests/openings-in.test.mjs): The same as openings-out inside the camper: cabinets, fridge, oven, drawers, closets, bench lids, the ledges by the bed, the cubby under the TV, the bath. You look into them from in front of them.
- [openings-out.test.mjs](../tests/openings-out.test.mjs): Nobody ever ends up inside anything outside: every door, lid, hatch, tray, awning and jack of the rig that can be reached from the ground is opened, and the walker tries to get into it from all sides, standing, …
- [openings-push.test.mjs](../tests/openings-push.test.mjs): Doors and trays that open or shut on somebody push him aside, never through his head; and minutes of wandering round the rig with everything open at once.
- [openings.mjs](../tests/openings.mjs): Shared by openings-out, openings-push and openings-in: opens the rig, runs openings.page.mjs in it piece by piece and collects what went wrong. OPENINGS=propane node --test tests/openings-out.test.mjs .
- [openings.page.mjs](../tests/openings.page.mjs): Runs in the page (openings-*.test.mjs): opens everything that can be opened, one thing after another, and tries to get the walker's head into it.
- [outline.test.mjs](../tests/outline.test.mjs): A part that stands out of the rig. The ledge in the knee panel once had one corner 9 m up: a tan pole went through dash and roof, and every other check found it in order (2026-12-25).
- [page.test.mjs](../tests/page.test.mjs): The page round the rig: what it keeps between visits, what it shows when it comes back, and what it does when the browser or the system takes something away.
- [picking.test.mjs](../tests/picking.test.mjs): If you can see it and point at it, you can use it: every visible piece of an opened door, lid, drawer or hood (inside faces included) must belong to a control, from any side and at any distance.
- [preheat.test.mjs](../tests/preheat.test.mjs): The build's list of shader programs (core/preheat.js), handed to a graphics driver that only counts. No browser.
- [rest.test.mjs](../tests/rest.test.mjs): While nobody moves and nothing runs, the page keeps its picture and draws nothing (core/still.js): a laptop without a fan stays cool.
- [rig.mjs](../tests/rig.mjs): Shared helper: the real rig (all three parts, real colliders) in headless Chrome, no rendering loop.
- [road.test.mjs](../tests/road.test.mjs): Out on Skyland Road, in the real page: one sets off, the land comes and goes, dust and tracks; gets out while it rolls and out of a truck that lies on its side.
- [roof.test.mjs](../tests/roof.test.mjs): Everything on the camper's roof must lie on it. The roof is bent: a low gable, a step, shoulders that fall outward, a rounded edge.
- [rooms.test.mjs](../tests/rooms.test.mjs): What the rooms mirror and how the eye adapts (core/roomprobes.js, exposure.js), and whether everybody who asks these services gets an answer.
- [serve.test.mjs](../tests/serve.test.mjs): The server of the finished page (scripts/serve.py), asked over one connection that stays open, as browsers and the way in from the internet do it. No browser.
- [sharp.test.mjs](../tests/sharp.test.mjs): The still picture in the screen's full resolution (core/sharp.js): put together from tiles it is the picture that would come out if everything were drawn at that resolution at once.
- [shell.test.mjs](../tests/shell.test.mjs): The camper's outer skin is one moulding: smooth everywhere, no fold, no crease, no notch, and closed: no open seam between two pieces of it (no browser; a second).
- [sides.test.mjs](../tests/sides.test.mjs): A switch does what its place says: of two controls side by side the one nearer the driver's side works what is on the driver's side, the one further ahead what is further ahead.
- [stays.test.mjs](../tests/stays.test.mjs): Gas struts and stays hold on to something at both ends, over the whole movement, and slide instead of stretching.
- [stickers.test.mjs](../tests/stickers.test.mjs): Stickers (materials with a negative polygonOffset) are drawn a little nearer than they lie, so that they do not flicker with the surface under them.
- [swing.test.mjs](../tests/swing.test.mjs): Everything that opens inside the camper must have the room to open.
- [systems.test.mjs](../tests/systems.test.mjs): Tanks, pump, heaters and battery (core/systems.js) by themselves, no browser: hours of camp life in a second.
- [three.mjs](../tests/three.mjs): three.js for code that tests and tools run inside the page (its path in Vite's cache changes)
- [touch.test.mjs](../tests/touch.test.mjs): Nothing floats: every part of the rig hangs on the camper's shell, on the truck or on the ground through a chain of parts that touch each other ("tv is floating, there is no gap in reality of course", user, …
- [walk-rig.test.mjs](../tests/walk-rig.test.mjs): Walk into the REAL camper: the built rig with its real colliders, in headless Chrome (~20 s). Hundreds of imperfect approaches at phone-to-desktop frame rates, walking and running.
- [walker.test.mjs](../tests/walker.test.mjs): Walking rules on small hand-made worlds (no browser; milliseconds).
- [windshield-edge.test.mjs](../tests/windshield-edge.test.mjs): The headliner's front edge, the pillar trims and the glass's black border follow one curve along the windshield. Each once had a line of its own.
- [zones.test.mjs](../tests/zones.test.mjs): Which room is this place in? core/zones.js answers twice: in the shader, for every pixel, and in the page, for the eye and the lamps.
