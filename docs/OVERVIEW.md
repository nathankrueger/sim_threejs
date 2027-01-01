# How the simulator works

This is a real-time 3D model of one real rig: a Northern Lite 10-2EXCD LE wet bath camper on a 2025 Ford F-350. It runs in an ordinary web browser, on a PC or a phone. You can walk around it, climb in, and use 215 controls, from the stove's igniter to the black tank's valve.

Nothing was drawn in a 3D program, and there is no game engine underneath. Every part is built by JavaScript code when the page opens. Claude wrote the code. The owner supplied the photos, the facts and the corrections.

| In numbers (23 December 2026) | |
|---|---:|
| Reference photos of the rig | 129 |
| JavaScript, including tests and tools | 21,300 lines |
| Separate shapes in the rig | 14,300 |
| Triangles | 3.9 million |
| Controls you can use | 215 |
| Lamps that really give light | 29 |

What it took in time, tokens and money is on the [effort page](EFFORT.md).

## The big picture

![Block diagram: photos, corrections and free forest photos feed two groups, things made once beforehand and the program itself; Vite builds the program, a web server hands it to PC and phone](diagrams/overview.svg)

- **Made once, beforehand:** work too slow to do while you watch. Its results are saved as files and loaded at the start.
- **The program:** builds the whole rig from code in a few seconds, then draws it.
- **The build:** packs everything into plain files. Any web server can hand them out; nothing runs on the server.

## What it is built with

| Technology | What it does here |
|---|---|
| JavaScript | the whole program, without a framework |
| Three.js | the layer between the program and the graphics chip: shapes, materials, cameras |
| WebGL 2 and GLSL | what the browser uses to draw; the special light is written as extra shader code |
| Web Audio | all sound, including the diesel, is computed; there are no recordings |
| Vite | runs the program during development and packs it for the site |
| C | the tracer that works out the indirect light, using all processor cores |
| Python | the web server, the logs and saving the surface images |
| Playwright with Chrome | opens the simulator without a window, for test pictures and automatic tests |
| Poly Haven | the free forest and ground photos, and the sky and close-up surfaces of the road |
| U.S. Geological Survey | the heights and aerial photos of the land along the road (3DEP, NAIP; public domain) |
| OpenStreetMap | the course of the roads, © OpenStreetMap contributors, ODbL |
| ez-tree | the twigs the trees by the road are made of (MIT) |
| Bright Star Catalogue | the 8,404 stars of the night on the road |

## How a part gets made

![Block diagram of the loop: look at photos, measure, write, render, compare, test, publish, the owner looks and corrects](diagrams/loop.svg)

The tie-downs show how it goes. In the first version the rod simply ran into the camper, without a proper hook or eyelet, and the owner sent a picture of it. So:

1. **Look:** nine photos show the tie-downs. One shows the hook close up, another the plate it pulls on.
2. **Measure:** the water heater door is in the same photo as the hook, and its size was known. That gave the scale: the steel tube is 2 cm wide. Five views agree that the rod starts 58 cm below the hook.
3. **Write:** a new file builds the tab, the hook, the turnbuckle and the plate for all four corners.
4. **Render and compare:** the first try put the front rod on top of the bed step. In the photos it ends just ahead of it, so it moved 5 cm.

Every correction is kept in a [log](CORRECTIONS.md) with the owner's exact words and whether it has been fixed.

## Shapes

All sizes are in metres, and one file, `src/layout.js`, holds the dimensions that the parts share: walls, windows, doors, tanks. Move a window there and the hole in the wall, its frame and its light move along.

Most parts come from a few basic methods:

- **An outline pushed through space:** cabinet doors, brackets, lettering.
- **An outline spun around an axis:** knobs, wheels, faucets.
- **An outline swept along a path:** hoses, grab handles, rubber seals.
- **A formula for a surface:** the truck's fenders and the camper's shell, where one curve has to run into the next.

The duvet is the exception. A cloth simulation dropped an oversized cover on the mattress and dragged it about until it lay like the one in the photo.

## Surfaces

The wood, wallpaper and countertop are **not** cut out of the photos. A photo already contains that day's light, shadows and reflections. They would stay in place when you move the sun or switch on a lamp, and you would see the same patch repeat.

Instead, the photos were studied for colour, pattern and scale, and a program draws matching material from scratch. For the oak, it imagines boards cut from a log. Each board gets its own growth rings, tone and warmth, and then the fine dark pores. Three images come out:

- **Colour:** the shade of each spot.
- **Bumps:** which way the surface tilts there, so that light catches the grain.
- **Shine:** how glossy or dull it is.

Each cabinet door takes its own piece of that sheet, so neighbouring doors differ.

The truck's paint is not an image at all. It is one dark blue, settings for metal and gloss, a clear coat, and tiny flakes calculated while drawing. Most of what you see in it is the forest being reflected. The Northern Lite graphics and the FX4 emblem were traced as points from pictures.

## Light

![Block diagram: sun, sky and bounced light, lamps and reflections meet the material in a shader; the exposure sets how bright the pixel gets](diagrams/light.svg)

Light does most of the work of making this look real. It comes from four places:

- **The sun** is live and casts real shadows. Move the time slider and they move.
- **Sky and bounced light** is the soft light that comes in through a window and off the walls. It is too slow to work out live, so the C program follows millions of rays beforehand and stores the result in a 3D grid. Each light source is stored separately, so a lamp's bounced light can be added when you switch it on.
- **Lamps** are live. Each has the size and shape of its lens, so shiny things mirror a lamp and not a dot.
- **Reflections** come from the forest photo outside and from pictures of the room inside. On a PC, mirrors and the fridge's black glass draw a real reflection.

The program knows three rooms: outside, the camper and the truck's cab. A lamp only lights its own room.

At the end, the exposure works like an eye. It opens in a dim room and closes in the sun, so you can see the cabinets and the view through the window at once.

## One picture

![Block diagram of a frame: five steps on the processor, then five on the graphics chip](diagrams/frame.svg)

This whole chain runs for every single picture. The order matters. Doors move before you walk, so that a door can push you aside, and what can be seen is decided before anything is drawn.

## Things that work

![Block diagram of the power, water and propane systems and what depends on what](diagrams/systems.svg)

The RV systems are simulated, not just animated:

- Without city water, the taps only run while the pump is on, the battery is connected and there is water in the fresh tank.
- The microwave and the air conditioner need shore power or the generator.
- Hot water has to be heated first, and using it cools the tank.
- With the pump on and a tap open, the pump runs in short bursts, as the owner described it.

Some things run faster than real life so that you can see them happen: the battery 8 times, propane 40 times.

**Sound** follows the same idea. The diesel is computed from its firing order, turbo and exhaust. The page is normally served over plain HTTP, where browsers switch off the best way to do that, so it falls back to loops the program renders for itself at the start.

**Walking** is a separate piece of physics. It keeps you out of walls, never lets you fall through a floor, lowers your head under the cabover ceiling and steps you aside when a door swings your way.

## Driving

The **Drive** button puts the rig on Skyland Road, off US 2 at Marias Pass in Montana. The land is the real one: its heights and colours come from government maps and aerial photos, and a tree stands wherever the photo shows a crown.

- **The rig stands still and the world moves.** That way everything worked out for the standing rig, from its light to what the mirrors show, stays valid.
- **The physics** works in steps of two thousandths of a second: a body on springs, two solid axles, six tyres, engine, converter, ten gears and brakes. Leaning in bends, diving under the brakes and rolling over all follow from the weights and the springs; none of it is acted.
- **Taking the camper off** goes as in real life: four turnbuckles off, front jacks swung out, legs down, up, and drive out from under it.
- **Crashes** bend metal for good. A cage of points runs through truck and camper, whatever is hit pushes the points, and every part follows the points round it. Mounts that are pulled too hard let go.
- **At night** every lamp that burns on the rig lights the road, and the stars stand where they do over Montana in July.

## Speed

Most of the speed comes from not doing things:

- **Not drawing what you cannot see.** From outside, the camper's furniture can only be seen through the windows and the door. What does not line up with one of them is skipped, and so is the engine while the hood is shut.
- **Not repeating work.** Shadows and positions are worked out again when something has moved, and a mirror keeps its picture while you stand still.
- **Loading in small steps.** Everything is sent to the graphics chip a few milliseconds at a time behind the loading screen.

The rule is that the picture must stay the same. A script draws views with these shortcuts on and off and compares every pixel.

## Phones and the Android problem

Phones get smaller images and simpler materials, because an iPhone closes a page that takes up too much memory.

On a friend's Android, nearly everything was invisible at first. A shader may only be handed a limited number of values, and Android phones only have to accept 224. Ours carried the full lists of lamps, lenses and compartments, up to 427 by a simple count. The phone refused those shaders without a word and left out everything drawn with them.

The lists now travel in a tiny image, 8 by 66 pixels, holding numbers instead of colours. That takes a single slot, and the largest phone shader is down to 204 values. Another script now checks every shader against the limit.

## How it is checked

Ten automatic test suites look for faults that have happened before. Nine of them open the real simulator in Chrome. They walk around at random and try to fall through floors, check that visible controls can be clicked, open the cabinets to see whether a door hits something, and run through the day looking for black pictures.

## What is not exact

- **Inferred parts:** where no photo shows a detail, it was worked out from the parts around it. Examples are the depth of the shower floor and what is behind the air conditioner's flaps.
- **The rear of the truck** sits about 10 cm too high. The loaded truck squats more than the model does.
- **Driving:** power, weights and tyre size are the real ones. Spring rates, the height of the centre of gravity, the axle ratio (3.55) and what it takes to break a mount or a tree are inferred.
- **The inside of the truck's bed** has never been photographed on this rig. It follows public photos of the same bed.
