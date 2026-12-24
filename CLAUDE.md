# Truck camper simulator

A photorealistic three.js simulator of the owner's own Northern Lite 10-2EXCD LE (wet bath) on a 2025 F-350, built from the photos in `_assets/`. The photos and the owner's words decide what is right: never invent a part, and say which details are inferred. How things work: `docs/ARCHITECTURE.md`; what is where: `docs/FEATURE_MAP.md`, `docs/CABINETS.md`, `docs/PHOTO_INDEX.md`.

## With every commit: update both logs

The owner wants `docs/CORRECTIONS.md` and `docs/EFFORT.md` to be up to date in every commit. Before each `git commit`, from the repo folder:

1. **Corrections.** `python3 scripts/messages.py --since=N` lists the owner's new messages (N is the last message number, at the end of `docs/CORRECTIONS.md`). Read each one. Write one line per correction to a file outside the repo, `message<TAB>exact quote<TAB>area<TAB>status`, using the areas and statuses already in the log and adding ` · invented` to the area if the part does not exist on the rig. Change statuses that this commit settles with lines like `=332-351<TAB>fixed`. Then run `python3 scripts/corrections.py FILE`, which adds the rows and recounts every number. With no new correction, run it without a file. The repeat offenders and greatest hits are kept by hand: update them when something belongs there.
2. **Effort.** `python3 scripts/effort.py` rewrites `docs/EFFORT.md`: tokens, hours, code, and the cost at API prices. If it reports a model with an unknown price, add that model's row from the official price page to `PRICES`; never guess a price.
3. Add both files to the same commit as the work.

Mark a correction as fixed only when the fix has been checked in a render or a test.

## Before anything goes live

Publish only with `scripts/publish.sh`. It runs `node scripts/release-check.mjs DIR` on the exact files that will be served: as a computer, a phone, devices without optional abilities, and Safari's engine; every shader accepted, no error, no missing file, every view compared with the plain way of drawing, doors and Explode used once. If it fails, nothing is published. Never go around it, and do not call work finished on the strength of the development version alone: a build once went live that drew half the truck black on a MacBook, because only the development version had been looked at. When a new shortcut or a new kind of failure appears, add it to the check.

## Working rules

- Tests: `./run_tests.sh` (docs/ARCHITECTURE.md explains the suites). `node scripts/sundots.mjs` searches for stray bright dots, `node scripts/leaks.mjs` for gaps in the shell.
- The site is served over plain HTTP only.
- `_assets/` is private and stays on this machine.
