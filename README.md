# Namma Bengaluru

A 3D open-world game set in the real streets of Bengaluru: an Android app (below) and a smaller version for mobile browsers, which covers Indiranagar and still goes by its first name, Namma Indiranagar.
The browser version is built with Three.js and Vite, installable as a PWA.

`npm install && npm run dev` to run; `npm run build` writes the static site to `dist/`.

Units are metres: x points east, z points south, y up.

| File | Job |
|---|---|
| `src/main.js` | Start-up, game loop, buttons |
| `src/vehicle.js` | Handling of every vehicle the player can drive |
| `src/traffic.js` | Moving and parked vehicles, crashes between vehicles |
| `src/signals.js` | Traffic signals and their timing |
| `src/walkers.js` | People and animals on the footpaths, riders, guests |
| `src/fight.js` | Punches and kicks: timing, reach, strength |
| `src/ragdoll.js` | Bodies that fall by physics and get up again |
| `src/police.js` | Crime reports, patrol cars, officers, arrests |
| `src/audio.js` | All sound, made in code |
| `src/minimap.js`, `mapscreen.js` | The map drawing and the round map; the large map with pins |
| `src/areas.js` | Places listed beside the large map |
| `src/nav.js` | Way to the pin: route, blue line on the road, turns in words |
| `src/post.js` | Finish on High and Ultra: soft shading in corners, sunbeams, glow, reflections on wet roads |
| `src/world/weather.js` | Hour of the day, rain, street lamps, wet ground, and the light every surface shares |
| `tools/bake/light.py` | Bakes the town's light grid and the evening, night and rain skies |
| `src/contact.js` | Soft shadows where things meet the ground |
| `src/damage.js` | Dents, scraped paint, sparks and smoke |
| `src/collision.js` | Walls and obstacles |
| `src/camera.js` | Follow camera |
| `src/input.js` | Two joysticks, with a keyboard fallback (WASD, Space, E, F) |
| `src/graphics.js` | Renderer, sun, sky, Low/High/Ultra settings |
| `src/world/plan.js`, `land.js` | Lie of the land outside the city, country roads; hills, beach and sea |
| `src/ground.js` | How a vehicle lies on a slope |
| `src/onfoot.js`, `body.js` | The player on foot; live body movement in a fight |
| `src/places.js`, `world/venues.js` | Pub, mall, beach shack, tea stall: loading, guests, things to do, beach ball |
| `src/world/interiors.js` | Rooms behind the doors of most buildings: loading, doors, stairs |
| `src/heist.js` | Money, the bank, its vault and the getaway |
| `src/story/missions.js` | The story as data: people, five chapters, 23 missions, eight side jobs |
| `src/story/engine.js` | Runs a mission step by step: scenes, goals, checkpoints, difficulty, stars, saving |
| `src/story/heists.js` | Three heists: way in, crew, preparation, shares |
| `src/story/life.js` | Arjun and Kavya, clothes, houses, garage and car upgrades |
| `src/story/events.js` | Things that start by themselves in the street |
| `src/story/ui.js`, `marks.js` | Mission list, talk, results; the lit rings and arrows in the street |
| `src/world/city.js` | Builds the streets from the map file |
| `src/world/materials.js`, `models.js` | Surfaces; vehicles, poles |
| `src/world/trees.js` | Trees and shrubs built from scans |
| `src/world/bodywork.js` | Shapes and drawn skins of cars and buses |
| `src/world/people.js` | Loads and draws the animated crowd |
| `tools/people/` | Converts the character library into `public/people*` |
| `tools/people/app.mjs`, `tools/godot/people.mjs` | The finer people of the Android app, into `assets/godot_people/` and `godot/data/people.bin.gz` |
| `tools/extract_overture.py` | One-time map download to `data/` |
| `tools/build_map.py` | Turns `data/` into `public/map/indiranagar.json` |
| `tools/interiors.py` | Decides which buildings have which rooms; run after `build_map.py` |
| `tools/names.py` | Street and park names into `public/map/names.json` |
| `tools/blender/` | Building fronts and rooms, with their light, and tree and grass pictures, made in Blender from CC0 scans |
| `tools/bake/` | Draws the sign and mural textures |

Stages: 1 test block, 2 OpenStreetMap, 3 textures and models, 4 landmarks, 5 traffic, people, fights, police,
map with pins and directions, open country and places to enter, story and side jobs (current), 6 optimisation.

## Android app (Godot, Vulkan)
`godot/` holds the native version, made with Godot 4.7.2 (.NET). The browser game builds the town once and exports it; Godot bakes that into one scene.

```
npm run build && npx vite preview --port 4173 &   # the browser game, which the exporter opens
node tools/godot/export.mjs out                   # writes the town, vehicles and ground
python3 tools/godot/wide.py                       # the wider city from data/wide.json.gz (about 4 minutes; pip install shapely numpy)
python3 tools/godot/country.py                    # land, country roads, metro, street light; packs godot/data/wide.bin.gz (pip install scipy pillow mapbox_earcut)
node tools/godot/people.mjs                       # works out how the people move
python3 tools/godot/towers.py                     # picks the plots with a tall tower, into godot/data/towers.json
python3 tools/godot/glass.py                      # finds the windows of each vehicle, into godot/data/glass.json
python3 tools/godot/prepare.py out                # copies them and the pictures into godot/
node tools/godot/story.mjs                        # missions, side jobs and heists into godot/data/story.json
python3 tools/godot/sites.py && python3 tools/godot/mini.py  # plans of the great places; the small pictures that rays see
cd godot && dotnet build && godot --headless --import && godot --headless -- --bake
tools/godot/engine.sh engine; export NAMMA_ENGINE=engine/libgodot_android.so   # once: an engine that can ask for ray tracing
../tools/godot/apk.sh namma.apk                   # signed app for arm64 phones
../tools/godot/bundle.sh namma.aab                # signed bundle for the Play Store, see store/release.md
```

In the app so far: town, countryside, day, night and rain, driving, walking, traffic, signals, people, fights, taking vehicles, police, dents and smoke, sound (all made by code in `godot/src/Audio.cs`), rooms to enter, the bank, guns, looting, heists, the story with side jobs, and the big map with a pin and directions.

Only in the app: the story, fifteen missions: twelve in six great places and three above the city (`godot/src/Above.cs`) (`tools/godot/campaign.mjs` holds every word and number; `godot/src/Infil.cs` and `InfilTick.cs` run people’s rounds, what they notice, disguises, traps, bodies and escapes; `Briefing.cs` draws the planning pages; `Site.cs` the places, made by `tools/blender/venue.py`, `sites.py`, `sites1.py`, `sites2.py`; it replaces the browser’s missions), a voice for every line (`tools/godot/voices.py` speaks them once with Kokoro into `assets/godot_voices/voices.bin`, run it again after changing a line; `godot/src/Voices.cs` plays them), the gun side jobs (`tools/godot/extra.mjs`), heists 4 and 5 (`tools/godot/heists2.mjs`), three side jobs in the wider city and heist 6 (`tools/godot/city.mjs`), rooms behind the doors of the wider city (`tools/godot/rooms.py`), homes, garages and car work (`godot/src/Own.cs`), taking cover, and seven more kinds of room (`tools/blender/rooms2.py`, baked into `assets/godot_rooms/`; `Rooms.cs` decides which doorways lead to them).

The great places are drawn on paper in one size and built 1.4 times larger by `tools/blender/bigger.py`, which keeps furniture its own size and prints a CHECK line for every spot or door that ends up inside something. `ornate.py` adds cornices, pilasters, balconies, curtains, beams, pictures and garden things; `denoise.py` cleans the baked light. Eight pictures per place, taken in its largest rooms, are what marble and polished wood mirror (`room.gdshader`).

The tall towers (`godot/src/Towers.cs`, `tower.gdshader`) stand on real large buildings, which keep their shops and doors. `Leafage.cs` fills out the crowns of the trees when the game starts.

The city of tomorrow is on at first (menu, City): `Craft.cs` its vehicles, `Sky.cs` what is solid up there, `Fly.cs` pods to fly and police drones, `Gadgets.cs` scanner, scout drone and stun gun, `Robots.cs` helpers in rooms, and `g_future` in the shaders its walls, roads, shop fronts and rooms. `--sky all` flies and fights through it without a picture; `--skypose in:bank,cafe` takes pictures of rooms. Help, “This phone”, lists frame rate and heat minute by minute.

Ray tracing (`godot/src/Rays.cs`, `godot/rays/`) is an option, off at first and only shown on phones whose graphics driver offers ray queries. It works at half size: one mirror ray and two short shade rays for each dot, against a simple copy of what is within 46 m. Godot 4.7.2 never asks the driver for ray queries, so `tools/godot/rayquery.patch` adds that, as Godot’s later source does. `--rays 2` tries it on a computer; `--raylook 1` shows only the mirrored light and `2` only the shade.

What the picture costs: `godot -- --shot x.png --eye x,y,z,yaw,pitch --bench noshadow,no:tree,rich=0` prints the graphics time with one part after another switched off.

The metro is in `godot/src/Station.cs` (where the stairs meet the street, walls and floors), `Hall.cs` (what a station looks like), `Coach.cs` (trains and timetable) and `Ride.cs` (tickets, passengers, announcements). Storey 50 is the hall, 51 the platforms and 52 the inside of a train. `tools/godot/metro_signs.mjs` draws the signs.

The city of the future is one switch (menu, settings, City; `--city Today` in a check). The shaders turn walls, roads, kerbs, roofs, towers, cars and the metro into panels and lines of light when the global `g_future` is 1; `godot/src/Future.cs` adds what was not there: spires, rings, landing decks and screens on the towers, lanes of flying pods, drones, holograms and lamp post screens. `tools/godot/future_signs.mjs` draws the screens (`assets/godot_future/signs.webp`).

Air and surfaces: `Weather.Air` and `haze_k`/`haze_far` in `street.gdshaderinc` decide how far one sees; above the roofs the air opens up to the hills. `rooftop()` in the same file draws every flat roof (screed, red tiles, white paint, gravel, panels, gardens) from the house's own colour, so nothing is stored for it. Extra samples close to the eye are tied to `g_rich` and to distance: Low and Medium stay light. The player's own car has its own inside (`Cabin.Desk`, `Cabin.Grip`; the live screen is `display()` in `cabin.gdshader`), other cars keep the simple one.

The wider city (14 km² more, west to Vidhana Soudha) is not baked: `godot/src/City.cs` builds the streets round the player on spare processor cores from `wide.bin.gz` and drops them again behind. `tools/godot/lanes.py` makes sure no lane ends in nothing.

Checks without a screen (`godot --headless -- --bare 1 …`): `--ride 1,2` from the street of one metro station through gates, platform and train to the street of another, `--fuss 51` shots on a platform (50 the hall, 52 in a train), `--hit 40` somebody run over at 40 km/h, `--falls 16` how far anybody who falls sinks into the ground, `--trip 2,4,20,0` a quick metro trip from inside the train, `--aim rifle` shots at all distances, `--tour 1` the quick metro trips and the way to every place, `--own 1` homes, garage and the new shops, `--sim 240` traffic, `--trouble 75` a fight and a chase, `--teach 1` the first lesson, `--pace 24,45,8` how the picture eases off on a pretend phone (ms for the picture, ms later on, ms for the game), `--steal 1` taking every kind of vehicle, `--wavs dir` writes the sounds, `--tale h1` plays a job or heist to the end (`--diff Hard`), `--infil a01` follows every way through a mission (`--infil 1` all of them, `--way wire` one, `--real 1` among people who can see), `--keep 1` saves and comes back in the middle of one and opens every spoken line, `--places 1` and `--legs palace` whether people can reach every spot of the great places, `--reach 1` walks somebody to every spot in every kind of room.
