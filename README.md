## DMV Crag Conditions ##

A live conditions checker for outdoor climbers in the DC / Maryland / Virginia area. Instead of guessing whether a crag is dry enough to climb, this app pulls real-time weather and river data and turns it into a plain-language, color-coded answer: green, amber, or red.





# DMV Crag Conditions

Interactive map that checks whether it's actually worth driving out to a climbing crag in the DC/MD/VA area right now, based on recent rain and (for the river-adjacent crags) how high the Potomac is running.

## Live site

_add GitHub Pages URL here once deployed_

## Why

Most of the local crags (Carderock, Great Falls) are right on the Potomac and get slick or unclimbable after rain. Regular weather apps don't tell you when it last rained *at the crag* or whether the river is high enough to flood the approach. This does both at once.

## APIs

- **Open-Meteo** (`api.open-meteo.com`) — current temp, wind, and hourly precipitation for the last 3 days at each crag's exact coordinates. This is how the app figures out how many hours it's been since it last rained at that specific spot.
- **USGS Water Services** (`waterservices.usgs.gov`) — live discharge (cfs) from the Potomac gauge at Little Falls (site 01646500). Used for the three crags right on the river, since high water is dangerous regardless of rain.

Two separate services, combined into one climbability read per crag.

## How the status is decided

Each crag has a rock-type-based "dry hours" number (granite dries faster than the metagraywacke at Carderock, for example). The app compares hours since last rain against that number:

- **Green** — past the dry window, should be good
- **Amber** — getting close but not fully dry yet
- **Red** — too recent, or (for river crags) the Potomac is running above a safe threshold

## Stack

Plain HTML/CSS/JS, no build step. Leaflet for the map, CARTO dark tiles as the basemap.

## Running it locally

Open `index.html` through a local server (VS Code's Live Server extension works, or `python3 -m http.server`). Don't just double-click the file, the fetch calls need it served over http, not file://.

## Files

- `index.html` — page structure
- `style.css` — all styling
- `crags.js` — crag list: coordinates, rock type, dry-hour thresholds
- `script.js` — API calls + status logic + map/UI rendering

## Limitations

- Six crags, hardcoded. Not pulling from a live database.
- The 8,000 cfs river threshold is my own estimate, not an official safety number.
- This is a planning tool, not a safety guarantee. Always check the base of the route yourself before climbing.

