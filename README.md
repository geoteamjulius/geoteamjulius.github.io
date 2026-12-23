# MB Geoteam

Company page at https://geoteamjulius.github.io/

`/clickable-map/`: `tools/clickable-map.sh` copies the engine and maps from `webflow-map`; `node tools/clickable-map-test.mjs` checks every map in headless Chrome.

`/maps/`: `node tools/map-pages.mjs --png && py tools/shrink-png.py` writes every page, file and sitemap line from the same maps (never edit the pages by hand); `node tools/map-pages-test.mjs` checks them.
