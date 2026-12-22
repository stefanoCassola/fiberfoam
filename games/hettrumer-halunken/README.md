# Hettrumer Halunken

An open-world browser game set in the real streets of Hettenleidelheim (67310) and Wattenheim (67319).
Streets come from open map data. House shapes, roofs, terrain, trees, hedges and the ground picture
come from the official survey of Rhineland-Palatinate.
People, shops, pubs and the story are made up. For adults (18+).

## Play

- **Phone or computer:** open the link, tap *Los geht's*. Landscape is best on a phone.
- **On your own computer:** run `python3 -m http.server` in this folder and open `http://localhost:8000`.
- **One file for a chat or USB stick:** run `python3 tools/build_single.py`. It writes `dist/hettrumer-halunken.html`, which opens by double click.

| | Phone | Keyboard and mouse |
| --- | --- | --- |
| Walk, steer | left thumb | W A S D |
| Look | drag on the right | mouse |
| Do something | tap the note that appears | E, Q |
| Get in or out | door button | F |
| Run, jump, brake | round buttons | Shift, Space |
| Fight | fist button | left click |
| Joint, horn, radio, camera | bag, buttons | G, H, R, C |
| Map, bag, settings | top buttons | M, I, Esc |

## What there is to do

Ten story missions, pizza deliveries, a mofa race, 30 hidden Dubbeglas tumblers, robberies, a safe to crack,
police that chase and lose you, pubs with a blood-alcohol level that ends in a blackout, joints that make the Elwetritsche visible,
cars, vans, tractor, bus rides, bicycles, scooters, motorbikes and mofas, and the village fair at weekends.
Private houses, schools and the cemetery hall stay locked on purpose.

## Files

- `index.html`, `css/`, `js/` – the game, plain scripts without a build step
- `data/world.json` – streets, buildings, land use and terrain in metres around the A6
- `assets/` – packed textures, ground pictures (`air_*.webp`), trees and characters
- `tools/` – the scripts that made `data/` and `assets/` from the sources in [CREDITS.md](CREDITS.md)

Add `?q=0`, `?q=1` or `?q=2` to the address to force a graphics level.
