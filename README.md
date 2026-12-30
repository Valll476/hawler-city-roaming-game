# عان دید دید

[![The game: cars driving up to the gate of the Citadel](game/cover.jpg)](https://valll476.github.io/hawler-city-roaming-game/)

**Play it: https://valll476.github.io/hawler-city-roaming-game/**

**عان دید دید** is a 3D driving game on the real street map of Hawler (Erbil), Kurdistan. You steer a car seen from above at a slight angle and roam every street and neighbourhood around the Citadel.

- the whole city: real streets, about 274,000 real building outlines, over a thousand place names in Kurdish and English
- 218 km of real footpaths through the parks, with lamps, benches, ponds and playgrounds along them
- 30 real footbridges over the big roads, with their stairs and people walking across
- the road out of the city to Shaqlawa, through the Masif Tunnel, and the bends up to the top of Mount Safin at 1,959 m, on the real lie of the land and the real road line
- 97 landmarks to find, with a look-around tour of the main ones, modelled by hand on their real outlines
- traffic off, light or busy; day, sunset, night, or the hour it is in Hawler right now, with the sun where it really stands; people on the streets
- weather: clear, rain on wet roads that shine, snow, dust, or changing by itself, the same for everyone who drives together
- taxi work: people wait at the roadside, name one of 800 real places and pay in dinars, with a tip for a quick and gentle ride
- races on six real courses, around the Citadel, along the rings, through the Masif Tunnel and up to the top of Safin: against your own best run, or live against your friends
- look around by dragging the picture, from the rooftops down to the street, with the real mountains on the horizon
- a car radio with live Kurdish stations, three old recordings of Hasan Zirak, Kurdish-style instrumentals, or your own songs
- keyboard, gamepad, or one thumb on a phone
- six people drive together and see each other on the map; a seventh waits in line, watching them, until someone leaves

## Playing together

Open the same address and press Drive. The first six to come get the six places. Whoever comes next stands in line, watches the others drive, and starts by themselves as soon as a place is free. If someone is waiting and a driver does nothing for four minutes, the game asks them "Still driving?" and passes the place on when there is no answer.

A word after `#` in the address, such as `…/hawler-city-roaming-game/#aram`, opens a separate city with six places of its own.

There is no game server. Every player's browser sends small messages to four free public message services (MQTT brokers) at the same time: HiveMQ, EMQX, Eclipse and shiftr.io. Everyone hears everyone there, so it works between any two networks, also between two phones on mobile data. One service that two players both reach is enough, and the title page says which ones are reached.

Nobody hands out the six places (`PLACES` in `game/js/seats.js`). Each browser works them out from what all the players say: who is in, and since when the others are asking. Only the name you type, your car and where it is in the game go through the services, and others could read that.

Those services are meant for tests and small projects and promise nothing. If none of them answers, everyone can still drive alone. To use one of your own, change the list at the top of `game/js/meet.js`.

## Put it on the web

The page is made for GitHub Pages: in the repository's Settings, open Pages, choose the branch `main` and the folder `/ (root)`, and press Save.

## Play it on your computer

There is nothing to install or build. Serve the `game` folder and open it in a browser:

```bash
python3 -m http.server 8123 --directory game
```

Then go to http://localhost:8123. After changing something in `game/js`, run `python3 tools/stamp.py`, so that players' browsers notice the update at once. Drive with W A S D or the arrow keys. A copy on your own computer plays alone; add `?live` to the address to join the players on the web.

## What is in here

| Folder | What it holds |
| --- | --- |
| `game/` | The game itself: plain JavaScript modules and three.js, no build step |
| `game/data/` | The map in small text files, made by `tools/build.py`, `tools/places.py` and `tools/paths.py`. Each is also there packed (`.gz`, a third of the size, made by `tools/pack.py`), which is what phones download |
| `game/data/safin/` | The mountain side: road, land and colours, made by `tools/safin.py`. It is only fetched when a player heads that way |
| `game/js/wild.js` | Draws the mountain side |
| `game/js/shapes.js`, `game/js/spans.js` | True outlines of the landmarks and the footbridges, made by `tools/shapes.py` and `tools/bridges.py` |
| `game/js/lm-*.js` | The hand-made landmarks, built with the tools in `game/js/kit.js` |
| `game/js/meet.js`, `game/js/seats.js`, `game/js/friends.js` | The connection between the players, the places and the line, and the other players' cars |
| `game/radio/` | The instrumental music, made by `tools/music.py` |
| `game/js/live.js` | The live Kurdish stations; add or change one here |
| `tools/` | Scripts that make the map, the outlines and the music, and take pictures |
| `tools/clear.py` | Takes walls that reach into a street back to the kerb. Runs last, before `tools/pack.py` |
| `tools/check/` | Test scripts: loading, routes, two to six players, touch, speed, memory. `seats.js` and `play4.js` need the npm packages `aedes` and `ws`, a message service to run locally |
| `tools/map/` | Small tools for looking things up in the map data |

World axes are x east, z south, y up, in metres from the Citadel (44.0092 E, 36.1912 N).

## Making the map again

The raw map downloads (about 60 MB) are not kept here. To fetch and rebuild them:

```bash
python3 -m venv .venv && .venv/bin/pip install -r tools/requirements.txt && mkdir -p data
```

```bash
.venv/bin/python tools/fetch.py && .venv/bin/python tools/build.py && .venv/bin/python tools/places.py && .venv/bin/python -W ignore tools/shapes.py && .venv/bin/python -W ignore tools/paths.py && .venv/bin/python -W ignore tools/bridges.py && .venv/bin/python tools/pack.py
```

The mountain side has its own two scripts (about 150 MB of downloads):

```bash
.venv/bin/python tools/fetch_safin.py && .venv/bin/python tools/safin.py && .venv/bin/python tools/clear.py && .venv/bin/python tools/pack.py
```

Overture removes old releases after a while. If the download fails, put a newer release in `REL` at the top of `tools/fetch.py`.

## Credits

The mountains on the horizon are computed by `tools/horizon.py` from open elevation data (SRTM, public domain, through [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)).

The land between the city and Mount Safin is made by `tools/safin.py` from three open sources. Its shape: Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. Its colours: contains modified Copernicus Sentinel data 2026 (Sentinel-2, 17 April 2026). Where its trees stand: © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Real streets, buildings and outlines: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Microsoft and the [Overture Maps Foundation](https://overturemaps.org), under the [ODbL](https://opendatacommons.org/licenses/odbl/). The files in `game/data/` and `game/js/shapes.js` are made from that data and stay under the same licence. Place names also come from the open Overture places list (Meta, Microsoft, Foursquare and others). [three.js](https://threejs.org) is under the MIT licence.

The live stations belong to their makers. The game only plays the streams they send out themselves; nothing is recorded or copied.

The Hasan Zirak station plays three recordings that are marked public domain on Wikimedia Commons, straight from there: [Kûř dellê feleka](https://commons.wikimedia.org/wiki/File:K%C3%BB%C5%99_dell%C3%AA_feleka_-_Hesen_Z%C3%AErek.ogg), [Şerte fiřê bidem](https://commons.wikimedia.org/wiki/File:%C5%9Eerte_fi%C5%99%C3%AA_bidem_bed_u_bedfe%C5%99%C3%AE_-_Hesen_Z%C3%AErek.ogg) and [شەو](https://commons.wikimedia.org/wiki/File:%D8%B4%DB%95%D9%88_-_%D8%AD%DB%95%D8%B3%DB%95%D9%86_%D8%B2%DB%8C%D8%B1%DB%95%DA%A9.ogg). It is left out when the game runs inside Claude, where a page may not load from other sites.

Building heights, shop signs and many fronts are guessed. Landmarks are modelled from open outlines and written descriptions, so they are approximations. The President's Palace stands on its true outline from the open map, but its walls, gates and gardens are free design. On Mount Safin the last 220 m to the top and the viewing place are made up; the open map ends the road just below the summit.
