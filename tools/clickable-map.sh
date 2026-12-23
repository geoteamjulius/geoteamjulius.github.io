#!/bin/sh
# Copies the engine and maps of ../webflow-map into /clickable-map/. The 400-element limit is Webflow's own, so it is lifted here.
cd "$(dirname "$0")/.." && cp ../webflow-map/public/maps/*.json clickable-map/maps/ &&
sed 's/const MAX_ELEMENTS = 400,/const MAX_ELEMENTS = Infinity,/' ../webflow-map/public/core.js > clickable-map/core.js && grep -q 'MAX_ELEMENTS = Infinity' clickable-map/core.js
