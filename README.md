# Namma Indiranagar

A 3D open-world driving game for mobile browsers, set in Indiranagar, Bengaluru.
Built with Three.js and Vite, installable as a PWA.

`npm install && npm run dev` to run; `npm run build` writes the static site to `dist/`.

Units are metres: x points east, z points south, y up.

| File | Job |
|---|---|
| `src/main.js` | Start-up, game loop, buttons |
| `src/vehicle.js` | Car handling and model |
| `src/collision.js` | Walls and obstacles |
| `src/camera.js` | Follow camera |
| `src/input.js` | Touch and keyboard controls |
| `src/graphics.js` | Renderer, sun, sky, Low/High settings |
| `src/world/testBlock.js` | Stage 1 test map |

Stages: 1 test block (current), 2 OpenStreetMap, 3 textures and models,
4 landmarks, 5 walking, traffic and mission, 6 optimisation.
