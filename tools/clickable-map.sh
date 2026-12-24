#!/bin/sh
# Copies the engine and maps of ../webflow-map into /clickable-map/. The element limit is Webflow's own, so it is lifted here.
cd "$(dirname "$0")/.." && cp ../webflow-map/public/maps/*.json clickable-map/maps/ && node tools/clickable-codes.mjs &&
# The branch kita-versija holds the fixes that wait for the Webflow review; use main when it is merged.
git -C ../webflow-map show kita-versija:public/core.js | sed 's/const MAX_ELEMENTS = [0-9]*,/const MAX_ELEMENTS = Infinity,/' > clickable-map/core.js && grep -q 'MAX_ELEMENTS = Infinity' clickable-map/core.js
