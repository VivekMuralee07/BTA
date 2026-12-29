# Namma Indiranagar

A 3D open-world driving game for mobile browsers, set in Indiranagar, Bengaluru.
Built with Three.js and Vite, installable as a PWA.

`npm install && npm run dev` to run; `npm run build` writes the static site to `dist/`.

Units are metres: x points east, z points south, y up.

| File | Job |
|---|---|
| `src/main.js` | Start-up, game loop, buttons |
| `src/vehicle.js` | Car handling and model |
| `src/traffic.js` | Moving and parked vehicles, crashes between vehicles |
| `src/signals.js` | Traffic signals and their timing |
| `src/walkers.js` | People and animals on the footpaths, riders, the player on foot |
| `src/damage.js` | Dents, scraped paint, sparks and smoke |
| `src/collision.js` | Walls and obstacles |
| `src/camera.js` | Follow camera |
| `src/input.js` | Touch and keyboard controls |
| `src/graphics.js` | Renderer, sun, sky, Low/High settings |
| `src/world/city.js` | Builds the streets from the map file |
| `src/world/materials.js`, `models.js` | Surfaces; vehicles, trees, poles |
| `src/world/bodywork.js` | Shapes and drawn skins of cars and buses |
| `src/world/people.js` | Loads and draws the animated crowd |
| `tools/people/` | Converts the character library into `public/people*` |
| `tools/extract_overture.py` | One-time map download to `data/` |
| `tools/build_map.py` | Turns `data/` into `public/map/indiranagar.json` |
| `tools/bake/` | Draws the facade, sign, leaf and mural textures |

Stages: 1 test block, 2 OpenStreetMap, 3 textures and models, 4 landmarks (Freedom Wall drawn),
5 traffic, signals, pedestrians, walking and crash damage (current); mission and minimap to follow, 6 optimisation.
