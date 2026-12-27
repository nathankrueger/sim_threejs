# sim_threejs

Interactive simulator of a Northern Lite 10-2EXCD LE wet bath camper on a 2025 F-350 DRW Lariat, in Three.js.

| Command | What it does |
|---|---|
| `./run_app.sh [options] [port]` | build from the files as they are now and serve on port 5173; `--status`, `--restart`, `--kill`, and `--help` for the rest |
| `./share.sh [options]` | share the simulator over the internet with one secret link, through Tailscale Funnel; `--help` lists the options |
| `./run_tests.sh [words]` | run the test suites, three at a time; `--plain` only those that need no browser (half a minute), `--list` names them |
| `./cloc.sh [--files]` | count our own code by language and by area, without libraries, build output or generated data |
| `npm run bake` | bake the indirect light again after moving walls, furniture or lamps |

How it is put together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). What was built from which photo: [docs/PHOTO_INDEX.md](docs/PHOTO_INDEX.md), [docs/CABINETS.md](docs/CABINETS.md).
