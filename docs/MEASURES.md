# Measurements of the camper

One consistent set of numbers for `src/layout.js`, `src/camper/exterior/contour.js` and `K` in `src/camper/interior/kit.js`. Read this before moving anything: a part that looks wrong in one photo is often right in ten others.

## How the numbers were found

1. In 88 photos (21 from outside, 67 from inside) the corners of known parts were read, about 1,800 readings of 730 different corners.
2. All cameras and all corners were solved **together**, first outside, then inside. A camera fitted to the model alone hides the model's errors; a corner seen in six photos cannot hide.
3. Fixed points of the frame:
   - scale: the truck's wheelbase, 4.470 m (Ford's sheet);
   - height: the underside of the wings at y 1.560 (8450, camper off the truck, confirms it within 1 cm);
   - length: x = 0 at the rear axle, as an average over all photos, because the camper stands up to 3 cm differently on the truck from one trip to the next.
4. Inside and outside hang together by the windows: a window is one object, so its middle is the same from both sides.
5. The solution explains the photos to 0.2 to 0.5 thousandths of the picture's width outside, 0.5 to 1.3 inside. `docs/photo-cameras.json` holds the cameras of this solution (`off` = distance to the measured corners, not to the model).

The owner's words come before every number (`docs/CORRECTIONS.md`), then the maker's drawings (IMG_5420, IMG_5421), then the solution.

**How sure:** A = many photos, 1 to 2 cm · B = two or three photos, 2 to 3 cm · C = one photo or inferred, 3 to 5 cm.

## Body

| What | Value (m) | From | Sure |
|---|---|---|---|
| Underside of the wings | y 1.560 | reference | A |
| Rear wall (door zone) | x -2.105 | 5813, 5597, 5911, 8330, 8489, 2824; drawing 5421: 136.6 in behind the front wall | A |
| Tip of the nose | x 3.407, y 2.482 | 9458, 5546, 1370, 8489, 5683; drawing: 217 in overall | A |
| Lower front wall, middle | x 1.326 at y 1.56, 1.367 at y 2.14 (leans) | 8450, 3061, 2824 | A |
| … its outer 18 cm | sweep back from \|z\| 1.05 to x 1.290 / 1.360 at the corner | 8450, 9458, 2824 | B |
| Lower rear box, front edge | x -1.240 at the top, -1.275 at the bottom, both sides alike | 2824, 9458, 1370, 5546, 5683, 8489 | A |
| Corner between its front and the wing's underside | rounded by 1.5 to 1.8 cm, built 1.6 | 2824, 1370, 5683, 9458 | A |
| Lower rear box, underside | y 0.970 | 2824, 9458, 5683; drawing: 23.25 in below the wing | A |
| Basement behind x -0.545 | 9 cm wider on both sides, upright end face; its outer edge rounded by 12 mm (the light falls off within 6 px of 1.8 mm in 2824, 10 px of 2 mm across both faces in 9458), the inner corner no more than 1 cm, built 8 mm (inferred) | 9458, 2824, 5683, 5421 | B |
| Half width at the seam | 1.236; leans in 3.8 cm per metre above, 4.2 below | 5813, 5597 | A |
| Seam moulding | its middle y 2.035 at the rear, 2.473 in front (the lower mould's widest line, 2.482, lies behind its upper half); step from x 0.480 to 0.672 | eight photos; in front read again row by row in 1370, 5546, 8489, 5683, 9458: 2.470 to 2.476 | A |
| Its profile | 35 mm high: a flange of 9 mm above and below, a half-round bead of 16 mm between two grooves of 1 to 1.5 mm (built as shallow valleys of 3 mm, or they are a row of dashes from 3 m on); every outer edge rolls over (radius about 5 mm), no flat face with a crease. How far it stands out is not measured: 12 mm at the flanges, 16 at the bead, as before | 5813 (light and dark line by line, 1.2 mm per pixel), 8489, 3060 | B |
| Rim of the upper mould along the front seam | above the seam moulding a belt that stands upright, up to y 2.515, then a soft ledge up to y 2.539, on it the side wall and the nose's sloping face. All round the nose, along both sides, down the slanting piece, where it runs out; nothing like it along the rear part (5813, 8489). At the nose's corners the ledge is 2.3 to 3.1 cm wide, the belt's edge upright for 3 cm | outline row by row in 1370, 2824, 5546, 8489, 5683, 1957 (4 to 7 pixels to the centimetre); 9458, 8450, 6271, 5965 | A for the heights, B at the nose |
| … how far it stands out on the sides | built 1.3 cm. No photo shows it edge on: 1.7 cm if the side wall is one plane with the rear part, 1.1 to 1.6 by the light on it (9458, 1370) | inferred | C |
| … the side wall above it | built nearly upright from y 2.54 to 3.05, so that from there on it is where it was; the real one probably leans in evenly and is up to 1.5 cm further in at the top. The valance's corner and the padded ceiling need that room | inferred | C |
| Side edge of the roof | y 3.287 at the rear, 3.312 at x 1.45, crisp corner x 2.765, y 3.175 | 5546, 9458, 1370, 2824 | A |
| Middle of the roof | low gable, 3.44 at the rear, 3.46 at most; step at \|z\| 0.64 to 0.68; shoulders fall 19 cm per metre; over the rear wall it ends in an upright face with a tight edge of 1 cm (built as `rearEdge` in contour.js), the three red lamps on it at y 3.377 | 5597, 5813, 8489, 8330 (the edge within 5 mm), 5614 | A |
| Cabover underside | y 2.143 | drawing: 46 in | A |
| Steps in the rear wall (outer zones 1.8 cm proud; a flat slope between two soft edges, each a bright line of about 8 mm in 5911) | \|z\| 0.615 to 0.665 on the driver side, 0.605 to 0.655 on the passenger side | 5813, 5911 | A |
| The same step, passenger side, height by height | its middle: z 0.60 at y 3.14, 0.615 at 2.67, 0.635 at 2.28, 0.65 at the seam (2.01), 0.64 at 1.81, 0.625 at 1.61, 0.61 at the lettering (1.29) and 0.60 at 1.01; it runs through the dash of "10-2EXCD", and the W and K stand clear of it on the flat. Built so (`stepLean` in contour.js), but upright again behind the rolled-up awning, from y 3.10 to 3.24; the driver's side is not read and stands upright | 5813; 5911 agrees from the roof to the seam, but stays at 0.645 below it; 3057 for the dash | B |
| Rear deck | top y 0.975, front edge x -2.650, its straight middle z -0.311 to 0.445, corners x -2.355, \|z\| 1.203; lip 4.6 cm | 5813, 5911, 8330, 5683 | A |
| Folding steps | bolts x -2.621, y 0.8725; upper tread's edge x -2.855, y 0.761; lower one x -3.073, y 0.555, 57.7 cm wide between the plates | 5813, 5911, 8330 | A |
| 3rd step | 59 x 21.5 cm, tread y 1.187, rail y 1.341, middle z 0.066 | 5813, 8330 | A |
| Ladder | rails z -0.835 and -0.531, 13 cm off the wall; treads y 1.294 + 0.3075 each | 5813, 5911, 3059 | A |
| Rear jacks | tube 5.3 cm, middle z -1.142 and 1.117, head's underside y 1.891 and 1.874, foot 0.64 | 5813, 5597, 5683 | A |
| Hood from below (X along the truck, z across) | blanket 4.35 to 4.84, half as wide as 0.63 to 0.69; clips 4.799/0.323, 4.690/0.539, 4.690/0.135, 4.457/0.544, 4.441/0.179; striker 4.987; buffers 5.085/0.712, 5.100/0.759; strut's ball 4.413/0.816; hinge nuts 4.218/0.819, 4.079/0.827; windows 4.212/0.464, 4.603/0.784, 4.860/0.117; opens 54 degrees there, 56 here | two pictures from an owners' forum (2023 F-250), both cameras solved together, most within 6 mm | B |
| Front wheel (z outward from the lip's edge) | lip 237.5 mm from the axle; cone 33 mm at r 150, 12 at 172, -5 at 190; meets the hub cover at 43; the cover is one straight barrel, r 126, its face at 105; windows r 159 to 214, half angle 0.276 | 6271: the wheel's place solved from the lip (1.8 mm), face and windows from 48 points on three windows (2 mm) | A |
| Lettering on the tyres' sidewalls | band r 300 to 337 between two fine rings, MICHELIN and LTX A/T each 45 degrees long, capitals 23 mm, small print r 260, three fine rings at the shoulder r 344 to 351 | 6271 unrolled through its camera | B |
| Round vents under the wing | plate 140 mm across, 5 thick, screws on r 53, five louvres 12.5 apart, up to 78 long, across the travel | 6070 | A |
| Rear wheel | lip r 237, cap r 124 and its barrel as wide (owner, 824), dish r 67, lug covers 28 mm on r 101 in rings of 35.5, Ford oval 79 mm, windows 108 mm long, r 145 to 193, 65 mm behind the cap | 2824; seen the same in 5683 and 9458 | A |
| Tow hooks | middle 445 mm from the centre line, y 0.609, front end level with the chrome | 9575, both hooks agree | A |
| Fog lamp's pocket | upright edge between panel and recess at z 0.855, lamp at z 0.778, y 0.635 | 9575 | B |
| Sill, passenger's side | hex bolt x 3.450, y 0.466; plate 3.358 to behind the arm, lower edge 0.456 then 0.4215; beam's lower edge 0.467, front end x 3.335; hanger x 3.206 to 3.291, y 0.431 | 7811, taken on the plane z 0.645 | B |
| Concealed hinges | compact face-frame hinge: cup 35 mm, its middle 22.5 mm from the door's hinge edge; wing plate 58 x 18 mm, two screws 45 mm apart (measured 43.9 and 43.6); on the frame a plate 45 mm tall, screws 32 mm apart; arm 14 mm wide. Strike of the roller catch 35 mm long | 3108 (door's plane solved from its corners), 3072, 3091 | A |
| Front jacks | tube 5.3 cm, middle x 1.525 z 1.152 (both sides), head's underside y 1.918, sleeve's lower end 0.628 (driver) and 0.605, foot 0.613 and 0.569; hinge x 1.399 z 1.162; side plate's rear corner x 1.240, lower edge y 1.483 | 3061, 3062, 5683, 8489, 9458, 2824, 5546, 1370 | A |
| Front jacks' bracket | plate on the front wall on both sides of the side plate, z 1.03 to 1.196, bolts at y 1.927, 1.903, 1.753, 1.615; three ribs at y 1.803, 1.676, 1.569, 4 cm long; flat bar on the tube's rear face down to y 1.145 | 9458 and 8450 (the bolts' heights agree within 7 mm), 3061, 2824 | A |
| Rear awning's plate on the roof | x -2.03 to the edge, z -1.01 to -0.91, four screws; on the wall down to y 3.18, z -1.035 to -0.885 | 5614, 8489, 5813 | B, passenger's side inferred |
| Front tie-downs | hook x 1.188 z 1.131 y 1.534; middle of the frame plate x 1.364 z 1.121 y 0.598 | 3061, 5683, 8489, 1370, 2824, 9458 | A, plate B |

## Heights inside

| What | Value (m) | From | Sure |
|---|---|---|---|
| Aisle floor | 1.394 | 3104, 5813, 0897, 3092 | A |
| Ceiling at the ridge | 3.426 = floor + 6 ft 8 (brochure) | 3076, 3085, 3092 | A |
| Ceiling elsewhere | `ceilingYAt(x, z)`: 7 cm lower per metre to the sides, the padded roll from \|z\| 0.612 to 0.70, then 19 cm per metre; over the bed all of it falls 12.8 cm per metre toward the nose. Round the skylight (x 1.86 to 2.47, \|z\| under 0.40) built level across, 1 cm under the ridge: the edge of its frame is one straight line in 3085 and 8408 | 3085, 2802, 3076, 3079, 3088 | A |
| Outline of the padded roll | `CEIL.roll`, drawn by `rollAt(x)`: sharp crease, front 1 cm proud of the crease, 6.5 cm high, a small hollow behind it. Over the bed, where the step behind it runs out, it stays a cushion of 4 cm and ends blunt and round at x 2.64 (3079, 3085, 8408) | its end on the walls in 3085, 3109, 2802, 5576, 2340; 3079 | A |
| Nose valance | from wall to wall, ends cut square on the side walls, upper corners in the corner of wall and ceiling (owner, 662; 3079). Upper edge along the ceiling: 3.152 to 3.160 measured, built 3.165 in the middle, 3.140 at 1 m, 3.131 at the ends (|z| 1.160): the roof's rounded edge outside leaves no more height there, and beside the ends the wall leans in by 1.7 cm (`noseLean`). Upper edge at x 2.776, leaning forward toward its lower edge. Black down to 3.078, arched from 0.62 m outward to 2.985 at the walls; the grey board behind it ends level at 3.00. White bead 8.5 mm along the joints ceiling/wall and slope/wall (3079, 3083) | 3085 (upper and lower edges point by point), 8408 (buttons, arch), 3079 and 3083 (how it leans, its ends on the walls), owner's picture 662 | A |
| Platform under the dinette, front step | 1.608 and 1.652 | 3104, 3095 | A |
| Boards that carry the dinette's platform | one at either bench, face 3.3 cm behind the bench's (z -0.221), 3.5 cm wide or a little more (built 3.8) | 3104 (rear one), 3095 (front one) | B |
| Bench deck, cushion, table top | 2.003, 2.095, 2.355 | 3077, 2340, 5576, 1488 | A |
| Counter top | 2.342 (it had been taken as 2.335 from 3101, 5576, 6178) | its front edge unrolled out of 3096, 2338, 6178, 5576: 2.344; the mosaic's foot in 2817, 5576, 3098: 2.341, 7879: 2.352; strip beside the range in 3101: 2.340; only on 2.342 to 2.346 do four photos give the sink's rim the same size | A |
| Kitchen uppers | 2.940 to 3.290 | 3096, 3085, 6178 | A |
| Dinette uppers, doors from the walls and between them | 13.3 cm from the rear wall, 13.7 from the front one, 11.2 between the doors; both doors 78.5 wide, 12 mm larger than their openings on every side | 2340, 3103, 3077 (rear 12.5 to 13.5); 1488, 3077, 3109 (front 13.8); 3103, 1488, 3077 (between them 10.6 to 11.2) | A |
| Water-heater panel | 8.5 x 7 cm, middle at x 0.702, y 2.2625; sticker's middle 54 mm lower | 3096, 2338, 6178 | A |
| Baskets of the spice rack | 0.165, 0.470 and 0.870 above the cabinet's floor | 3072 | C |
| Fridge | 1.850 to 3.280 | 6518, 5576, 3108 | A |
| Fridge, gap between its doors | 2.755 (was 2.792) | 6518 (2.748), 5576 (2.757), maker's picture (2.755), 3108 (2.775) | A |
| Fridge, white tub: opening | 1.935 to 2.711, x -0.474 to -0.972 | 6518: four corners within 2 mm | A |
| Freezer, white tub: opening | 2.794 to 3.170, same width | maker's picture of the DM2672, scaled on 6518 | B |
| Fridge shelves, tray under the fins | 2.101, 2.324, 2.516; tray 2.438 to 2.451 | 6518 | A |
| Fridge lamp | lens 2.390 to 2.433, 21 to 25 cm behind the face, right wall | 6518 | A |
| Doors of the tall cabinets | end at 3.278, 11 cm under the ceiling | 3092, 3108, 5576 | A |
| Bed platform | 2.220 | drawing: 49 in; 3085 | B |

The old model had the floor 9 cm lower and the ceiling flat at 3.337. Inside photos asked for furniture 5 to 12 cm higher, outside photos for windows where they were: both are right once floor and ceiling go up and the ceiling is bent.

## Lengths and widths inside

| What | Value (m) | From | Sure |
|---|---|---|---|
| Rear wall, front wall (room side) | x -2.065, 1.305 | 3067, 3085, 3091 | A |
| Wall with the clock | x -0.636 | 3065, 3066, 2340 | A |
| Bath doorway | x -1.495 to -0.980 (51.5 cm) | 3072, 3093, 3094 | B |
| Wet bath: sill | inner rail's top 1.545 (white unit ends at z -0.285), board the door runs on 1.489, its face z -0.200 straight down to the floor, 2.4 cm of plank before the carpet; board that keeps the open door: as high as the inner rail, ends 3 cm into the doorway | 3072, 3074, 3092, 3094 solved together | B, heights within 2 cm |
| Wet bath: pan | floor 1.412 (7.7 cm under the door's board: one steps over the sill); foot x -1.481 to -0.952, far side z -0.666; edge on the ledge x -1.527, z -0.756, ledge 1.625. Its far side fits exactly inside the 9 cm by which the basement is wider there outside | 3074 and 3094 agree within 4 mm; 9458, 5421 | B |
| Wet bath: drain | x -1.005, z -0.361, rim 7.7 cm across | 3074, 3094 | A |
| Wet bath: vanity | top 2.268, edge z -0.784 from x -1.28 forward, S-curve to the soap ledge at x -1.51; no lip: it rolls over (3 cm radius) and runs down to z -0.842 at the ledge; hollow along its foot 2.4 cm (the wider band in the photos is the counter's shadow) | edge: 3074 and 3075 agree within 5 mm; foot: 3073 and 3074 within 1 cm | A |
| Wet bath: soap dish | tray x -1.769 to -1.545, z -1.130 to -1.058, 6.5 mm deep, six ribs every 36.8 mm that almost touch, gap in the front rim at x -1.582 at the tray's own depth, nothing stands out | 3074 and 3075 within 4 mm; shape: close-up of the same dish in Truck Camper Magazine's review of a 2017 10-2 EX CD | A |
| Wet bath: sink, faucet | rim's middle x -1.258, z -0.956, 35.6 x 24.2 cm; faucet's bar x -1.050, z -0.955 | 3074, 3075, 3073 | A |
| Wet bath: aluminium strip | y 2.322, a screw every 6 in, one at x -1.184 | 3073, 3074, 3075 | A |
| Wet bath: walls | rear wall x -1.912, 45 degree corner 12 cm toward the driver's wall z -1.145; front wall x -0.893, corner 14 cm; door's wall z -0.290 | rear corner: both its edges in 3073 and 3074 within 5 mm; front 3074, 3075 | B |
| Medicine cabinet's catch | one strip of white plastic 27.5 mm high (y 2.930 to 2.9575), about 1.8 thick: tab 21 mm wide on the frame's right side, hairpin 13 mm behind its face, front turn 29 mm before it, 14 mm out to the side at the blunt corner, free end 14 mm before the face | 3075 for the places, the owner's close-ups of 2026-12-29 for the section | A |
| Medicine cabinet | door x -1.484 to -1.074 (its edge lies in the catch, 6 mm past the frame, whose edge is at -1.080), y 2.655 to 3.223; frame behind it y 2.689 to 3.197; boards' tops 2.796, 2.870, 3.020, floor 2.7175 | 3073, 3074, 3075 agree within 8 mm | A |
| Hand shower | holder x -0.922, y 3.068, z -0.995; head's face -1.038, 3.231, -0.931; hose clip -0.968, 2.659, -1.045 | 3073, 3074, 3075 | A |
| Towel | print's field 505 x 850 mm from z -0.493, y 3.100; free edge z -0.956 at the rail, -1.002 at 30 cm, -1.034 at 50, -1.067 at the foot, 86 cm down | flattened out of 3073; 3074 agrees; edge within 2 cm | A; edge B |
| Towel rail | 6.2 cm off the wall, y 3.100, front bracket z -0.946 | 3074; the rear one is hidden (24 in rail taken) | B |
| Toilet paper's cover | plate 166 x 157 mm on the rear corner, foot y 2.598, right edge at the driver's wall; box 118 mm wide, 12 cm out, top level to 5 cm from the wall; lip 1.25 cm; four screws | place: 3073 with 3074 (gap 1 mm); shape: the review's close-up, its camera solved from the soap dish (plate 172 x 158 there) | A |
| … the paper's torn end | 104 mm wide, y 2.545, 6 cm in front of the wall, one corner missing | 3073 and 3074 within 1 mm | A |
| Wood of its sides, from the door to the white unit | 4.65 cm: strip 2.3, bead 0.9, strip 1.4 | 3073; 3094 gives 4.4 | B |
| Toilet | Thetford Aqua-Magic V, the low one: 38.4 x 45.2 cm, rim 13.5 in over the ledge (maker's figures); rim 0.346, lid's edge 0.374, step between the tiers 0.262, foot of the lower tier 0.145 over the ledge; opening of the seat 25 x 29 cm, its middle 1.5 cm ahead, so the ring is 57 mm wide in front and 64 at the sides; middle x -1.642, z -0.505 | heights: 3073; opening: 3074, solved with the seat's outline and the plate (6 px); hinge plate's corner 3074 with 3092 (gap 5 mm); short pedestal 3072 | B |
| Fridge column, partition | x -1.046 to -0.432 | 5576, 6518, 3108 | A |
| Range | x -0.363 to 0.191 (its frame; middle -0.086, read again beside the simulator through the same cameras) | 3098, 3099, 3100, 2338, 2817 | A |
| Sink | rim x 0.235 to 0.757, z 0.578 to 1.106 (522 x 528 mm); bowl 0.260 to 0.731, 0.603 to 1.015, 123 mm deep, drain 0.482, 0.852 | the rim unrolled onto the counter's plane out of 3097, 2817, 3091, 5576: they agree within 5 mm; depth from the leaning walls and the strainer's flange (3097) | A; depth B |
| Tap, heights over the rim | axis x 0.489, z 1.050; cone's seam 142, middle of the arch 386, barrel 92, its end 83 beside the axis; head's joint 232 in front and 265 high, its foot 178, leaning out by 9 degrees; lever's tip 63 in front and 82 high | rays of 3096, 3097, 3101, 6178, 5576, 3091 laid through each other: they pass within 2 to 9 mm | A |
| Benches and table | x -0.636 to -0.040, table to 0.731, front bench to 1.305; the table's front edge stands 3 cm over the benches | 3077, 3095, 3104 | A |
| Table's support (Cass Hudson "Dream Dinette", sticker) | wooden box on the wall 50.5 cm wide, 4.4 deep, its cap 2.199 to 2.2195; cream frame 39.5 cm wide, deck to 2.1625, 2.2 deep, window 1.680 to 2.088; the plate that slides in it 37 cm wide, 2.31 to 1.977 with the table up, 35 cm lower as a bed; leg 84 cm, slide under the table 52 cm in front of its foot (up) and 78 cm (down) | 3095, 3102, 3104 (they agree within 5 mm), 3110 | A |
| Aisle face of benches and spice cabinet | z -0.188 | 3104, 3105, 3095, 3072, 3103 | A |
| Aisle face of the fridge column and of what stands behind it | z 0.500 (solved: 0.484) | 3108, 3092, 3101 | A |
| Aisle face of the kitchen's low part: range, sink, forward drawer | z 0.530: fronts at 0.503 to 0.518 (read twice), 21 mm in front of it; the step beside the fridge 0.527 to 0.536 | 2338 with 6178, 2817, 5576 | A |
| Edge of the counter | z 0.502 | 2817 | B |
| Oak strip on the partition's edge | z 0.493 to 0.502, 11 mm wide, flush with the paper | 2817, 5576, 3101 | A |
| Bed opening, outer edge of its wood | z -0.711 to 0.665, y 3.294 (upper corners within 2 mm); boards 20 mm thick, 8 mm in front of the wall, inner edge rounded off by 5 x 7 mm, all corners mitred. Clear width inside them -0.6905 to 0.6445, top 3.274 | 3085, 3119, 3121 | A |
| … its sill, steps and rail | sill 2.400 outside, 2.420 inside; both steps with a slanting board: corners at z 0.4765 / y 2.362 and 0.5145 / 2.400, on the driver's side z -0.2415 / y 2.384 and -0.2575 / 2.400 (the post's inner face -0.221: joint with the rail beside the seat back, 3085; joint of the slant -0.249: 3102, 3103); feet of the two posts 2.159; rail between them 2.164 to 2.218, 6 mm behind their front | 3085; 3103 and 3102 for the driver's side (joint at z -0.249); 3105, 3109 | A, driver's side B |
| Moulding across the front wall | y 2.170 to 2.181, from the driver's wall to the post and from the other post to the kitchen | 3109, 3105, 3085, 3107 | A |
| Closet beside the bed | face at \|z\| 0.818, from x 1.413 to 1.875; opening x 1.468 to 1.836, y 2.655 to 3.220; moulding inside on the side wall y 2.536 | 3081 with 3085, 3077, 1488 | A |

| Plates on the control wall (middle x, y; width x height) | solar controller -1.683, 2.176, 15.1 x 9.4 cm; Awning Control -1.877, 2.173, 6.8 x 6.6; Awning Lights -1.876, 2.101, 6.9 x 6.6; In/Out -1.942, 2.175, 4.1 x 6.7; battery disconnect -1.726, 1.609, 9.5 x 7.4 | 3122 with 3069 and 3070; read on the wall's solved place z 0.484 | A |
| Fire extinguisher | axis x -1.917, 4.4 cm in front of the wall; foot y 1.456, neck ring 1.773; 7.6 cm thick; lever's tip 1.813 | 3122, 3069, 3070 | A |
| Devices on the clock's wall | clock 18.9 x 15.3 cm, middle y 3.264 z -0.352; fan remote y 3.035 z -0.289; tank monitor y 3.053 z -0.414; thermostat y 3.018 z -0.642 | 3065 | A |
| Cubby in the control wall | door x -1.642 to -1.401, y 1.632 to 1.941; hole in the panel x -1.632 to -1.415, y 1.652 to 1.936; 48 cm deep | 3122, 3070; the depth: owner | A |
| Jack remote | 11.2 x 5.25 x 2.55 cm; on the cubby's floor, head to the rear, x -1.470 to -1.582, its front edge 9 cm behind the wood | 3070 for length, height and place, the owner's picture for its shape | B |
| Wardrobe pulls | feet at y 2.684 and 2.831 | 3068, 3092 | A |
| Bath door | mirror's lower edge y 2.565, latch 3 cm under it; wood on the inside too (owner), there without a frame (inferred) | 3093 | B |
| Privacy drape | lower edge y 2.614, post 5 cm wide, latch holes y 3.050 to 3.078, strap y 2.96 | 3121, 3119 | A |
| Cubby under the TV | top board y 2.700 to 2.718 inside an edging 10.5 mm thick and 32 mm high (y 2.698 to 2.730) along the front (z 0.761 to 0.7715) and the nose end (x 1.919 to 1.934), level with each other, 2 cm out from face and papered side (x 1.914); the TV's strap ends at y 2.535; door x 1.442 to 1.864, y 2.425 to 2.670 | 3080, 3084, 3088, 3089, 3090 within 5 mm; door 3088 and 3090 within 1 cm | A, lip and door B |
| Wood box beside the bed opening | front x 1.428, its corner toward the aisle z 0.780 (was 0.803), flush with the cubby's face | 3086, 3087 | A |
| TV arm's wall plate | 21.6 x 12.5 cm, middle z 0.869 y 2.982, 1.7 cm past the box's corner; six screws at z 0.950 / 0.886 / 0.792 (upper row y 3.022, lower 2.946); rod with a ball 5.6 cm long at z 0.964 y 2.986 | 3086, 3087 | A |
| TV arm | first joint x 1.472 z 0.834, first tube's middle y 2.990; 1" square tubes, 13.3 cm and 20.1 cm from bolt to bolt, 2.4 mm apart, ends 14.5 mm past the bolts; barrels 18 mm thick; pin 2.8 cm from the elbow | one fit over 3084 to 3090, 1.3 times 6 px on average | A |
| TV | 54.5 x 33.0 cm, 41 mm deep, its front 8.6 cm in front of the last joint, its middle 7 cm below the second tube; hangs 2 degrees out of level; bracket 100 x 100 and 200 x 100 mm holes, its middle 3.6 cm above the set's | 3084 to 3090 | A, depth B |
| TV's places (first tube, second tube, screen; 0 = nose, 90 = driver) | in the opening 66.5, 100.6, 129.5; at the bed -10.5, 10.5, 45 | 3086; 3088, 3089 | A |
| Streaming stick | 99 x 30 x 14 mm, middle 28.5 cm to the right of the set's middle seen from behind, lower end 19 cm below it, turned 22 degrees | 3085, 3086, 3088 | B |
| Second round black speaker, in the passenger ledge's face | middle x 2.003, y 2.380 | 3090 (top edge and both sides) | C |
| Speaker and vents on the benches' table sides | speaker 15.5 cm across, four screws on the slant; vents 14.1 cm, screws at 30, 150 and 270 degrees; middles 11.2 cm behind the bench's face, 1.8765 and 1.7205 high | 3095 (drawn beside it), 3104, 3116; owner | B |

## Openings

| What | Value (m) | From | Sure |
|---|---|---|---|
| Entry door frame | z -0.251 to 0.488, y to 3.190 (74 x 182 cm) | 5813, 5597, 5911, 8330, 3057 | A |
| Kitchen window | x -0.257 to 0.425, y 2.453 to 2.857 | six outside, five inside | A |
| Dinette exit window | x -0.446 to 0.544, y 2.456 to 3.014 | 5683, 8489, 3077, 2340 | A |
| Cabover windows | x 2.005 to 2.685, y 2.600 to 3.015 | 5546, 9458, 8489, 3079 | A |
| Cab window | z -0.075 to 0.345, y 1.697 to 2.012 | 8450, 3105, 3107 | B |
| Generator door | x -1.950 to -1.332, y 1.016 to 1.487, frame 2.5 cm wide | 2824, 9458 | A |
| Plumbing door | x -1.915 to -1.563, y 1.020 to 1.465, frame 2.2 cm | 5683, 3060 | A |
| Battery, propane, fridge, water heater, shower, under the stairs | `OPENINGS.compartments` | 2824, 5546, 1370, 5683, 8489, 5813 | A |
| Side awning, stowed | cover y 3.15 to 3.23, folded arms 3.08 to 3.15, front at z 1.36, gap between the arms x -0.44 to -0.36 | 9458, 5546, 2824 | A |
| … its wall brackets | tips x -1.875 and 1.31 at y 3.225, slanting down to x -1.74 at y 3.07 | 5546, 1370; 9458 | B |
| Side awning, out | the roll itself travels (Carefree Latitude, maker's manual 070005-301): 2.15 m, 5.25° down, roll at y 2.99, z 3.46; arms hinge at x -1.625 and 1.050 on the wall (y 3.11), elbows 16 cm under the straight line, valance 24 cm | owner's night photo of 2026-12-24, camera solved from 11 points; the strips' ends met within 2.4 px of 497 | C |
| Rear awning, stowed | arms at z -0.956 and 0.961, their ends y 1.846, foot 1.566; roller y 3.27, 4.9 cm in radius, 10 cm off the wall; housings y 3.112 to 3.335 | 5813, 5597, 5683, 2824 | A |
| Rear awning, out | roller 2.23 m from the wall at y 3.17, elbow 1.04 m at 2.41, joint on the wall y 3.022 | 8330 | C |
| Skylight | x 2.180, z 0 | 3085, 3121, 8408, 5614 | A |
| Skylight from outside, in its own frame (x along the roof from the middle of the opening, y off the roof) | lid: lower rim x -0.295 to 0.369, half width 0.415, 4 cm over the roof; pane x -0.20 to 0.32, half width 0.374, bowed: 11 cm over the roof at the rear, 13 in the middle, 10 in front; foot x -0.377 to 0.390, half width 0.460, 3 cm high | corners in 5614 and 6251, outline in 9458, shape in 2772 | B |
| TV antenna | 41 cm across at the lip; wall upright, 7 cm high, then a ring sloping in by 3.7 cm over 3.8, a level top; lip's lower edge 7 cm over the roof at the rear; feet: rear (1.40, 0.11), driver's side (1.552, -0.281) on a white block 6 cm high; lead through the roof at (1.33, -0.18) | 5614 with 6251 (1 pixel apart), 9458 | A, third foot inferred |
| Air conditioner's cover, its edges | block at the rear 56 cm wide at y 3.72, narrowing to 38 cm at x 0.38; middle row of holes on the shoulder between side wall and block | 5614, 6251, 9458 | B |
| Skylight, its frame inside | x 1.895 to 2.440, z -0.404 to 0.358, 22 mm thick; opening x 1.988 to 2.361, z -0.349 to 0.297; end rails 33 and 30 mm (built 8 mm further to the passenger's side, within the roof's cut) | 3085, 8408, 3121 within 1.5 cm | A |
| Side windows over the bed, inside | stays: elbow y 2.920, tube 12 mm thick, 17.2 cm long; grey board behind the valance ends at y 2.964 | 3079, 3083, 3088, 3089 | A |
| Main fan | x -1.330, z 0.245 | 3067, 3076, 5614 | A |
| Bath fan | x -1.470, z -0.875; its lid a wedge, 38 cm long, 7 cm high toward the rear, 2.5 cm at the hinge in front, on a curb 3 cm high; bed of sealant straight, its inner edge at the roof's step | 3073, 3075; 5614, 5683, 8489 | B |
| Bath lamp | right beside the fan's plate (42.5 cm wide), 3 mm from it; x -1.1975, z -0.86 | 3073, 3074, 3075 drawn beside them; owner | A |
| Cover of the air conditioner on the roof | x -0.36 to 0.71 (middle 0.175), 74 cm wide; top level at y 3.72 from x -0.27 to 0.37, 3.70 at 0.47, 3.65 at 0.55, 3.57 at 0.63; rear face leans 9 cm over the last 10 cm of height; three rows of holes at y 3.605, 3.63, 3.655; DOMETIC on both sides, middle x 0.34, y 3.63 | 5546, 9458, 5683 within 3 cm; footprint 5614 | A |
| Solar panels, top of the frame | across: x -1.10 to -0.43, y 3.502; the long ones x -0.35 to 1.13, inner edge (z 0.46) y 3.505 at the rear and 3.530 in front, outer edge (z 1.105) 3.348 and 3.373 | 5546, 9458, 5683 within 2 cm | A |
| Range hood's outlet | x -0.272 to 0.053, y 2.933 to 3.084, at its lower edge 4.5 cm deep in the middle and 3 cm at the ends, upper corners rounded by 3.4 cm, under it a box down to 2.910 | 9458, 5546, 2824 within 1 cm; its bulge 3128 | A |
| 120 V outlet on the passenger's wall | middle x 0.015, y 1.612; 12 x 7.7 cm; stands out 25 to 31 mm along its top edge, 14 to 22 mm at the lower one (one reading of 27) | 3128, 6070, 9458, 5546 | A |
| Tyres (Michelin LTX A/T2, LT245/75R17) | 60 wide grooves round, in turn with as many narrow cuts; main grooves in the middle and 4.3 cm to either side; the outer ribs' short cuts lengthwise 2.2 and 3.2 cm from their groove; maker's name twice in a dark field, LTX A/T2 twice between them | 0230, 6271 | B |
| Speaker outside, both alike | ring 15.4 cm across, grille 12 cm with twelve slots 9.6 mm apart, round bars at 23.5 and 11 mm from the middle, screws 65 mm from it | 2824 (slots counted), 5546, 9458 | A |
| Cutting board on the sink | 523 x 440 mm, 13.5 thick on a dark layer of 4, corners 40 round; groove 10 wide, its middle 14.5 inside the edge, round the slot in a bow up to 78 from the front edge; slot 49 x 27, its middle 47 from the front edge | one rectangle fitted to 3096, 2338 and 2796, 8 mm rms (it lay a little differently each time) | B |
| Range, from a zero 4.5 mm under the counter's top down | knob panel 0.025 to 0.095, its middle at z 0.488; door 0.105 to 0.383; mouth 0.147 to 0.358, 416 wide; underside 0.404; drawer below 0.513 to 0.747 (x -0.360 to 0.185) | 3101 and 5576 (door open), 2817 (shut), within 1.5 cm | A |
| Low fronts (x, y of their outlines, plane z 0.509) | sink's tilt-out front 0.2195 to 0.6445, 2.206 to 2.307, its pull's feet at 2.276; doors 0.225 to 0.733, top 2.191; forward drawer 0.792 to 1.238, 2.1445 to 2.3005, pull 2.223 | 6178, 2338, 5576, 3096 unrolled, within 5 mm | A |
| Pantry's fronts | x -1.352 to -1.066; door 2.658 to 3.270, its pull's middle 2.963; drawers 2.331 to 2.642, 2.005 to 2.316, 1.667 to 1.989 | 3092, 5576, 3122, 6518 unrolled onto z 0.470, where they agree best (within 1 cm) | A |
| Fridge's surround; drawer under it | x -1.024 to -0.440; x -1.022 to -0.451, y 1.669 to 1.823, pull's feet 1.743 | 6518, 3092, 3108 | A |
| Knobs of the range | stand 34 mm out of the panel: collar 8.7, ring 2.4, skirt 8.2, grip 15; middles 107, 90, 90, 90 mm apart, 63 mm under the range's zero | 3099 from straight above, 3098; 3101, 6178 unrolled onto the panel's plane | A |
| Oven door, inner side, from its foot | raised frame 424 x 206 from 32 up, glass 384 x 162, clear part 360 x 139; eight holes at 17, 42 apart; screws at 123 and 239, 241 from the middle; slots for the hinges at 240 | 3101, 5576 | B |
| Cooktop frame | tube 26.5 wide, 27.5 high round three sides; low ledge in front 19.5 under the counter, 38 deep; the bar over it belongs to the front pane, 25 high | 3098, 2796, 2338, 2817, 7879 | A |
| Front edge of the counter | oak strip cut at 45 degrees, 4.4 leg; laminate below it 23; board 4 to 5 | 3096, 2817 | A |
| Radio | 252 x 120 mm, middle z 0.973, y 2.6225 | 4465, 2796, 3101, 3107 unrolled onto its face, within 5 mm | A |
| Wall under the radio (z, y) | outlet 70 x 114, middle 0.834, 2.4995; Station 106 x 43.5, middle 0.942, 2.5255, sockets 44 apart; rack 0.8785 to 1.178, 2.370 to 2.465, 93 deep, 28 over the counter | 4465, 3101, 2796, 2338, 6178, within 5 mm | A |
| Paper towel holder | plates 54.5 x 131, middles x 0.7535 and 1.1625, y 2.835; arms reach 67.5; dowel 19 thick, y 2.8455; the roll's tube hangs on it | 2338, 3096, 6178, within 2 mm | A |
| Cooktop grate, side bars' lower stretch | from 168 to 231.6 mm behind the back edge, 3.6 lower, slopes 5 long | 3100 | B |
| Badge "Limited Edition" | 30.4 x 10.1 cm, middle x -1.257, y 2.593 | 2824 | A |
| Antenna | x 1.590 | 9458, 1518, 5614 | B |
| Ledges beside the bed | top y 2.495, front edge at z 0.812; lids 44.5 x 27 cm and 2 cm thick, lying on it: x 2.067 to 2.512 and 2.564 to 3.009, z 0.834 to 1.104 | 3079, 3083, 3088, 3089 within 1 cm | A |

A window's `inner` rectangle is the hole in its cream frame inside; the outer one is the dark pane. They belong to one window and move together.

**White margins round the lower doors** (owner, 23 December): generator door 5 cm to the front edge of the box, 1.6 cm to its lower edge, 13 cm to the rear wall. A frame may never reach the rounded edges.

## The truck's end behind the box

The rear edge of the taillight stands at x -1.20 to -1.21, its front edge at -1.00 (2824 and 5683, both sides, 1 cm). The box is 3.5 to 6 cm behind it: the small gap the owner asked for. The old notes that put the lamp at -1.29 used a camera that hung on the box's wrong edge.

Read again on 24 December, edge against edge at full size: on the passenger side (2824) 3.4 cm at y 1.31, 4.7 cm at y 1.08, 5.2 cm at y 1.00; on the driver side (5683) 5 cm at y 1.45, 7 cm at 1.33, 8.7 cm at 1.15. It widens downward because the box's front leans back; through it one sees the tub's white side wall. Built: 3.5 cm at the bed rail, 4.3 cm at the upper lens, 8 cm at the box's lower edge, the same on both sides (`tests/clearance.test.mjs` keeps it so). The box's front face is flat: the sweep of the lower front wall belongs to that wall alone.

The bed side round the lamp stands upright up to 4 cm below the rail while the rest of it leans in from 10 cm below: the edge of that field comes down 5 cm ahead of the lamp (x -0.95) and turns over the lamp's front corner in a quarter circle of 9 cm (5683, 2824, 6810; B).

The bed side's end above the lamp (24 December): seen from the side one soft bulge, furthest back at y 1.42 (x -1.207), 0.5 cm shorter at 1.392, 1.4 cm at the lamp's upper edge (1.359) and rounded off over the cap (5683). Seen from above it turns the corner in about 17 cm along the bed and 12 across, a soft curve that sets in slowly: from 45° it lies 5.4 cm inside the lamp's corner (9458). A, for what is said here; that it runs on across the back to z 0.82, where the lamp ends, is inferred. The paint ends at y 1.440 (6810); the cap's top is one even line at 1.457 from the cab to the end (9458: 1.458, 5683: 1.454). In 6810 the tailgate is shut: the piece that seems to stand on the cap's last half metre is the tailgate's top and the far rail (1621, 370 in the photo), and the fine line 1.3 cm before the end is the gap to the tailgate. `TAIL` and `railCap()` in `src/truck/bedside.js`.

Behind the bumper one looks into a dark recess: the sill under the end of the bed floor, with an oval hole left of the middle (z -0.21, 9 x 6 cm) and a slot at z 0.39, 10 cm long (5911, 6070). The owner wants it "sunken down in and black": built 9 cm further in than the bed sides end, x -1.112, the line of the bed floor's end. The two photos alone would put it nearer to the bumper, x -1.16 (slot) to -1.24 (oval hole), but they miss each other by 3 to 5 cm there (C).

## Where the photos do not agree

- Heights of the truck against the camper differ by up to 11 cm between trips (load, tyres). They are not errors of the camper.
- The kitchen's aisle face comes out 1.5 cm nearer to the wall than modelled; left alone, the low drawers need the depth.
- The rear wall's inside comes out at x -2.02 instead of -2.065, by one lock and one switch plate (C); left alone.
- 3073, 3074 and 3075 (bath) were wrong by up to 20 cm near their lower edge, because each had been given a lens of its own (2374 to 2435 pixels). All photos of that evening come from one lens (14 mm). Solved together with 3092 and 3094 and one lens of 2290 pixels they agree within a few pixels ("Wet bath" above). Heights near the floor still float together by up to 4 cm; the aisle's floor and the toilet's known height (18 in) hold them. Lamp and fan come out 3 cm higher than built; left alone, the roof's shoulder is right above. 3107 was solved again with the counter's front edge as a line; the first solution hung on the front wall alone and lay 11 cm too low.
- The ceiling is not quite straight along the cabin. The roll's crease lies at y 3.40 by the clock, 3.37 under the air conditioner, 3.39 at x 0.8 and 3.43 at the front wall's room side (3085 and 3109 agree), but 3.39 on the wall's bed side (2802). Built is one height, 3.383. The rise in front would need a higher roof than the outside photos allow; so the dark strip over the front upper door is 2.5 cm high instead of 6.

## Measured, not yet built

For whoever builds the single parts:

- Battery case: 18 cm wide, 20.8 cm high up to the lid (5662). The model's old case is only scaled down to that.
