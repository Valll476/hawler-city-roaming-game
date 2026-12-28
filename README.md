# hawler-city-roaming-game

A 3D driving game on the real street map of Hawler (Erbil), Kurdistan. You steer a car seen from above at a slight angle and roam every street and neighbourhood around the Citadel.

- the whole city: real streets, about 274,000 real building outlines, over a thousand place names in Kurdish and English
- 218 km of real footpaths through the parks, with lamps, benches, ponds and playgrounds along them
- 30 real footbridges over the big roads, with their stairs and people walking across
- 92 landmarks to find, with a look-around tour of the main ones, modelled by hand on their real outlines
- traffic off, light or busy; day, sunset and night; people on the streets
- a car radio with songs sung in Kurdish, Kurdish-style instrumentals, or your own songs
- keyboard, gamepad, or one thumb on a phone; live driving with friends when it runs as a Claude artifact

## Play it on your computer

There is nothing to install or build. Serve the `game` folder and open it in a browser:

```bash
python3 -m http.server 8123 --directory game
```

Then go to http://localhost:8123. Drive with W A S D or the arrow keys.

## What is in here

| Folder | What it holds |
| --- | --- |
| `game/` | The game itself: plain JavaScript modules and three.js, no build step |
| `game/data/` | The map in small text files, made by `tools/build.py`, `tools/places.py` and `tools/paths.py` |
| `game/js/shapes.js`, `game/js/spans.js` | True outlines of the landmarks and the footbridges, made by `tools/shapes.py` and `tools/bridges.py` |
| `game/js/lm-*.js` | The hand-made landmarks, built with the tools in `game/js/kit.js` |
| `game/radio/` | The music, made by `tools/music.py` and, for the sung songs, `tools/voice/` |
| `tools/` | Scripts that make the map, the outlines and the music, and take pictures |
| `tools/check/` | Test scripts: loading, routes, two players, touch, speed, memory |
| `tools/map/` | Small tools for looking things up in the map data |

World axes are x east, z south, y up, in metres from the Citadel (44.0092 E, 36.1912 N).

## Making the map again

The raw map downloads (about 60 MB) are not kept here. To fetch and rebuild them:

```bash
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt && mkdir -p data
```

```bash
.venv/bin/python tools/fetch.py && .venv/bin/python tools/build.py && .venv/bin/python tools/places.py && .venv/bin/python -W ignore tools/shapes.py && .venv/bin/python -W ignore tools/paths.py && .venv/bin/python -W ignore tools/bridges.py
```

Overture removes old releases after a while. If the download fails, put a newer release in `REL` at the top of `tools/fetch.py`.

## Credits

Real streets, buildings and outlines: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Microsoft and the [Overture Maps Foundation](https://overturemaps.org), under the [ODbL](https://opendatacommons.org/licenses/odbl/). The files in `game/data/` and `game/js/shapes.js` are made from that data and stay under the same licence. Place names also come from the open Overture places list (Meta, Microsoft, Foursquare and others). [three.js](https://threejs.org) is under the MIT licence.

The singers on the radio are made by a computer from the open [AsoSoft recordings](https://github.com/AsoSoft/AsoSoft-TTS-Speech-Corpus-for-Central-Kurdish) of a real Kurdish voice (MIT licence, © 2022 AsoSoft; offered for research and non-commercial use). Tunes, words and playing are original. More in [tools/voice](tools/voice/README.md).

Building heights, shop signs and many fronts are guessed. Landmarks are modelled from open outlines and written descriptions, so they are approximations.
