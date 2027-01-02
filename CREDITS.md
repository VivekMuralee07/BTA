# Credits and licences

## Map data
© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the
[Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/).

Downloaded once from [Overture Maps Foundation](https://overturemaps.org), release 2026-12-16.0,
which also adds some building outlines from Google Open Buildings (CC BY 4.0 / ODbL) and
Microsoft ML Buildings (ODbL). `data/raw.json.gz`, `public/map/indiranagar.json` and `public/map/names.json` are
databases derived from this data and are available under the ODbL.

Building heights, road widths, extra trees, walls, poles, footpath routes, street furniture, signal positions, signal timings and parked vehicles are estimates
made by `tools/build_map.py`, not map facts.

## Textures: Poly Haven, CC0
| File in `public/tex` | Source |
|---|---|
| `asphalt`, `asphalt_n` | [Asphalt 02](https://polyhaven.com/a/asphalt_02) |
| `pavers`, `pavers_n` | [Square Concrete Pavers](https://polyhaven.com/a/square_concrete_pavers) |
| `dirt`, `dirt_n` | [Red Dirt Mud 01](https://polyhaven.com/a/red_dirt_mud_01) |
| `grass` | [Grass Ground](https://polyhaven.com/a/grass_ground) |
| `trees`, `trees_n`, `trees.json`, `trunk`, `trunk_n` | [Jacaranda Tree](https://polyhaven.com/a/jacaranda_tree), [Island Tree 02](https://polyhaven.com/a/island_tree_02), simplified and rendered by `tools/blender/tree.py` |
| `blades` | [Grass Medium 01](https://polyhaven.com/a/grass_medium_01), rendered by `tools/blender/clumps.py` |
| `plaster` | [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) |
| Android app: `walls`, `walls_n` | [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall), [Grey Plaster 02](https://polyhaven.com/a/grey_plaster_02) |
| Android app: `tiles`, `tiles_n` | [Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02) |
| Android app, in twice the detail: `asphalt`, `asphalt_n`, `dirt`, `dirt_n`, `grass`, `sand`, `hill`, `rock`, `rock_n` | the same scans as above and below: [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Red Dirt Mud 01](https://polyhaven.com/a/red_dirt_mud_01), [Grass Ground](https://polyhaven.com/a/grass_ground), [Coast Sand 01](https://polyhaven.com/a/coast_sand_01), [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), [Rock Face 03](https://polyhaven.com/a/rock_face_03) |
| Android app: `yard`, `yard_n` | [Asphalt 04](https://polyhaven.com/a/asphalt_04) |
| `sky`, `env` | [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) |
| `sky_evening`, `env_evening` | [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) |
| `sky_night`, `env_night` | [Qwantani Moonrise (Pure Sky)](https://polyhaven.com/a/qwantani_moonrise_puresky) |
| `sky_rain`, `env_rain` | [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) |

| `sand`, `hill`, `rock`, `rock_n`, `boards` | see the scans below |

### Scans used in Blender for building fronts, land and rooms (CC0)
Rendered or baked by `tools/blender/` into `public/tex/facade*` and `public/venues/`, and the app-only rooms into `assets/godot_rooms/`.

Surfaces: [terracotta_floor_tiles](https://polyhaven.com/a/terracotta_floor_tiles), [herringbone_parquet](https://polyhaven.com/a/herringbone_parquet), [large_floor_tiles_02](https://polyhaven.com/a/large_floor_tiles_02), [aerial_grass_rock](https://polyhaven.com/a/aerial_grass_rock), [aerial_rocks_02](https://polyhaven.com/a/aerial_rocks_02), [brick_wall_12](https://polyhaven.com/a/brick_wall_12), [coast_sand_01](https://polyhaven.com/a/coast_sand_01), [concrete_floor_worn_02](https://polyhaven.com/a/concrete_floor_worn_02), [concrete_wall_008](https://polyhaven.com/a/concrete_wall_008), [damp_beach_sand](https://polyhaven.com/a/damp_beach_sand), [dark_paneled_wood](https://polyhaven.com/a/dark_paneled_wood), [fabric_pattern_05](https://polyhaven.com/a/fabric_pattern_05), [granite_tile_03](https://polyhaven.com/a/granite_tile_03), [interior_tiles](https://polyhaven.com/a/interior_tiles), [marble_01](https://polyhaven.com/a/marble_01), [painted_metal_shutter](https://polyhaven.com/a/painted_metal_shutter), [plastered_wall_02](https://polyhaven.com/a/plastered_wall_02), [plastered_wall_04](https://polyhaven.com/a/plastered_wall_04), [rock_face_03](https://polyhaven.com/a/rock_face_03), [roof_planks](https://polyhaven.com/a/roof_planks), [thatch_roof_angled](https://polyhaven.com/a/thatch_roof_angled), [white_plaster_02](https://polyhaven.com/a/white_plaster_02), [wood_floor](https://polyhaven.com/a/wood_floor), [wood_table_001](https://polyhaven.com/a/wood_table_001), [wooden_panels](https://polyhaven.com/a/wooden_panels), [worn_shutter](https://polyhaven.com/a/worn_shutter)

Objects: [gaming_console](https://polyhaven.com/a/gaming_console), [BarberShopChair_01](https://polyhaven.com/a/BarberShopChair_01), [Chandelier_03](https://polyhaven.com/a/Chandelier_03), [ClassicNightstand_01](https://polyhaven.com/a/ClassicNightstand_01), [Rockingchair_01](https://polyhaven.com/a/Rockingchair_01), [Sofa_01](https://polyhaven.com/a/Sofa_01), [brass_diya_lantern](https://polyhaven.com/a/brass_diya_lantern), [brass_pot_01](https://polyhaven.com/a/brass_pot_01), [calathea_orbifolia_01](https://polyhaven.com/a/calathea_orbifolia_01), [carved_wooden_elephant](https://polyhaven.com/a/carved_wooden_elephant), [chinese_cabinet](https://polyhaven.com/a/chinese_cabinet), [classic_laptop](https://polyhaven.com/a/classic_laptop), [coffee_table_round_01](https://polyhaven.com/a/coffee_table_round_01), [desk_lamp_arm_01](https://polyhaven.com/a/desk_lamp_arm_01), [dining_table](https://polyhaven.com/a/dining_table), [drawer_cabinet](https://polyhaven.com/a/drawer_cabinet), [metal_office_desk](https://polyhaven.com/a/metal_office_desk), [modern_arm_chair_01](https://polyhaven.com/a/modern_arm_chair_01), [modern_coffee_table_01](https://polyhaven.com/a/modern_coffee_table_01), [modern_wooden_cabinet](https://polyhaven.com/a/modern_wooden_cabinet), [ornate_mirror_01](https://polyhaven.com/a/ornate_mirror_01), [painted_wooden_nightstand](https://polyhaven.com/a/painted_wooden_nightstand), [plastic_monobloc_chair_01](https://polyhaven.com/a/plastic_monobloc_chair_01), [security_camera_01](https://polyhaven.com/a/security_camera_01), [side_table_01](https://polyhaven.com/a/side_table_01), [vintage_electric_kettle](https://polyhaven.com/a/vintage_electric_kettle), [wall_clock](https://polyhaven.com/a/wall_clock), [wooden_bookshelf_worn](https://polyhaven.com/a/wooden_bookshelf_worn), [ArmChair_01](https://polyhaven.com/a/ArmChair_01), [CashRegister_01](https://polyhaven.com/a/CashRegister_01), [CoffeeCart_01](https://polyhaven.com/a/CoffeeCart_01), [GreenChair_01](https://polyhaven.com/a/GreenChair_01), [Ottoman_01](https://polyhaven.com/a/Ottoman_01), [bar_chair_round_01](https://polyhaven.com/a/bar_chair_round_01), [boombox](https://polyhaven.com/a/boombox), [brass_vase_01](https://polyhaven.com/a/brass_vase_01), [cardboard_box_01](https://polyhaven.com/a/cardboard_box_01), [ceiling_fan](https://polyhaven.com/a/ceiling_fan), [ceramic_vase_01](https://polyhaven.com/a/ceramic_vase_01), [dartboard](https://polyhaven.com/a/dartboard), [dining_chair_02](https://polyhaven.com/a/dining_chair_02), [exterior_aircon_unit](https://polyhaven.com/a/exterior_aircon_unit), [football](https://polyhaven.com/a/football), [hanging_industrial_lamp](https://polyhaven.com/a/hanging_industrial_lamp), [lifebuoy](https://polyhaven.com/a/lifebuoy), [metal_trash_can](https://polyhaven.com/a/metal_trash_can), [mid_century_lounge_chair](https://polyhaven.com/a/mid_century_lounge_chair), [modular_street_seating](https://polyhaven.com/a/modular_street_seating), [outdoor_table_chair_set_01](https://polyhaven.com/a/outdoor_table_chair_set_01), [pachira_aquatica_01](https://polyhaven.com/a/pachira_aquatica_01), [planter_box_02](https://polyhaven.com/a/planter_box_02), [potted_plant_01](https://polyhaven.com/a/potted_plant_01), [potted_plant_02](https://polyhaven.com/a/potted_plant_02), [potted_plant_04](https://polyhaven.com/a/potted_plant_04), [round_wooden_table_01](https://polyhaven.com/a/round_wooden_table_01), [round_wooden_table_02](https://polyhaven.com/a/round_wooden_table_02), [shrub_02](https://polyhaven.com/a/shrub_02), [sofa_02](https://polyhaven.com/a/sofa_02), [sofa_03](https://polyhaven.com/a/sofa_03), [steel_frame_shelves_01](https://polyhaven.com/a/steel_frame_shelves_01), [steel_frame_shelves_03](https://polyhaven.com/a/steel_frame_shelves_03), [television_02](https://polyhaven.com/a/television_02), [vintage_suitcase](https://polyhaven.com/a/vintage_suitcase), [wine_barrel_01](https://polyhaven.com/a/wine_barrel_01), [wine_bottles_01](https://polyhaven.com/a/wine_bottles_01), [wooden_picnic_table](https://polyhaven.com/a/wooden_picnic_table)

Android app, guns and crates: [service_pistol](https://polyhaven.com/a/service_pistol), [bolt_action_rifle_7_62](https://polyhaven.com/a/bolt_action_rifle_7_62), [ammo_box](https://polyhaven.com/a/ammo_box); the other eight guns are made by code (`tools/godot/guns.py`), and so are the towers.

Android app, the six great places: [Camera_01](https://polyhaven.com/a/Camera_01), [Lantern_01](https://polyhaven.com/a/Lantern_01), [Television_01](https://polyhaven.com/a/Television_01), [book_encyclopedia_set_01](https://polyhaven.com/a/book_encyclopedia_set_01), [ceramic_vase_02](https://polyhaven.com/a/ceramic_vase_02), [ceramic_vase_03](https://polyhaven.com/a/ceramic_vase_03), [electric_stove](https://polyhaven.com/a/electric_stove), [fancy_picture_frame_01](https://polyhaven.com/a/fancy_picture_frame_01), [hanging_picture_frame_01](https://polyhaven.com/a/hanging_picture_frame_01), [hanging_picture_frame_02](https://polyhaven.com/a/hanging_picture_frame_02), [hanging_picture_frame_03](https://polyhaven.com/a/hanging_picture_frame_03), [mantel_clock_01](https://polyhaven.com/a/mantel_clock_01), [modern_ceiling_lamp_01](https://polyhaven.com/a/modern_ceiling_lamp_01), [painted_wooden_shelves](https://polyhaven.com/a/painted_wooden_shelves), [pot_enamel_01](https://polyhaven.com/a/pot_enamel_01), [standing_picture_frame_01](https://polyhaven.com/a/standing_picture_frame_01), [throw_pillows_01](https://polyhaven.com/a/throw_pillows_01), [vintage_microwave](https://polyhaven.com/a/vintage_microwave), [vintage_wooden_drawer_01](https://polyhaven.com/a/vintage_wooden_drawer_01), [wicker_basket_01](https://polyhaven.com/a/wicker_basket_01), [wicker_basket_02](https://polyhaven.com/a/wicker_basket_02), [wooden_display_shelves_01](https://polyhaven.com/a/wooden_display_shelves_01), [wooden_stool_01](https://polyhaven.com/a/wooden_stool_01), [wooden_table_02](https://polyhaven.com/a/wooden_table_02)

## People and animals: Microsoft Rocketbox, MIT
`public/people.bin`, `public/people/*` and `assets/godot_people/*` are adapted from the
[Microsoft Rocketbox avatar library](https://github.com/microsoft/microsoft-rocketbox): models simplified,
animations sampled (walking, sitting, dancing, drinking and more), riding and fighting poses added, textures shrunk and retinted by `tools/people/`.

```
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The faces in the story (`public/story/`) are pictures of these same models, taken in the game. The story and
every person and company in it are made up.

## Made for this project
In the app the wider city (`data/wide.json.gz`: Ulsoor, MG Road, Cubbon Park, Vidhana Soudha) comes from the same Overture Maps release: roads, buildings, water, parks and the metro line are real, under the same licences. The famous buildings, stations and trains are simple models made in code (`godot/src/Marks.cs`, `godot/src/Metro.cs`) from their real outlines, not copies of plans or photographs; heights, fronts, shop names, train times and fares are invented.

The country round the city, the sea, the hills, the mall, the pub, the bank, the beach shack, the tea stall and the inside of every building are invented and not real places. Shop signs, the Freedom Wall panels, vehicles, traffic signals, street furniture, palms, poles and the app icon (`tools/icon`) are
generated by code in this repository. The small pictures in `public/map` are taken from the game itself. All shop names are invented. Music and sounds are made by code. The Freedom Wall
panels are new drawings that follow the real wall's layout (name strip, Kannada and English names,
portrait); they do not copy the painted artwork. The QR patterns are decoration and do not scan.
Which people appear, and in what order, is partly a guess.

## Fonts, used only to draw the sign pictures
The screens of the future city (`assets/godot_future/signs.webp`) are drawn with them too; the names and pictures on them, like the flying pods, drones and holograms, are made up for this game and belong to no real company.

The metro signs of the app (`assets/godot_metro/signs.webp`) are drawn with them too; the stations, trains, symbols and advertisements are made up for this game and belong to no real company. Baloo Tamma 2 and Poppins, both under the [SIL Open Font License 1.1](https://openfontlicense.org).

## Software
| Library | Licence |
|---|---|
| [three.js](https://threejs.org) | MIT |
| [Blender](https://www.blender.org) (used to make files, not included) | GPL |
| [Vite](https://vite.dev) (build only) | MIT |
| [vite-plugin-pwa](https://vite-pwa-org.netlify.app) / Workbox | MIT |

## Android app
Made with [Godot Engine](https://godotengine.org/license), MIT licence, © 2014-present Godot Engine contributors, © 2007-2014 Juan Linietsky, Ariel Manzur.
The engine in the app is built from Godot 4.7.2 with one small addition from Godot’s own later source (`tools/godot/rayquery.patch`), under the same licence.
Includes the [.NET runtime](https://github.com/dotnet/runtime), MIT licence. It uses the same map data, pictures and models as listed above.

## Voices: Kokoro 82M and sherpa-onnx, Apache License 2.0
Every line of the story (`assets/godot_voices/voices.bin`) was spoken by a computer with [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M)
run through [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), by `tools/godot/voices.py`. The voices are made up and belong to no real person. The model itself is not in the game.
