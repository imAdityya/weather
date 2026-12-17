# Weatherly

Open the extracted `index.html` in a modern browser. This is a static HTML, CSS and JavaScript site with no build step. Live forecasts require internet access. To use device location, serve the directory over HTTPS or localhost and allow location access when prompted.

For local development, run `python3 -m http.server 3000` in this directory and visit http://localhost:3000/.

## Features

- Search by city, city and country, or six-digit Indian PIN. Choose a suggestion or press Enter for the first match.
- View current conditions, the US Air Quality Index, the next 24 hours, seven daily forecasts and local sunrise and sunset times.
- Use the arrows or swipe through the hourly forecast. Switch between Celsius and Fahrenheit, or choose light and dark themes.
- Hyderabad is the initial city. Use the location button to request device coordinates. Location access is optional and there is no IP lookup.
- Temperature and theme preferences and the last successful default-city forecast are stored locally where available. The site includes an example of a recorded Hyderabad forecast. If live data cannot load on startup, the site labels the saved data and shows its timestamp. Use Refresh to retry.

## Data and assets

[Open-Meteo](https://open-meteo.com/) provides city geocoding, weather and US AQI data. The standard public endpoints require no API key. Review [usage terms](https://open-meteo.com/en/terms) before a commercial launch. The air-quality data includes [CAMS](https://atmosphere.copernicus.eu/) forecasts.

The optional `pins.js` index is adapted from the [GeoNames postal code dataset for India](https://download.geonames.org/export/zip/IN.zip), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Entries represent district names and approximate median coordinates by PIN. Coverage and coordinate precision vary.

DM Sans is bundled with its SIL Open Font License in `fonts/`. Illustrations are SVGs in `images/`. The day or night landscape follows the forecast location's daylight, independently of the interface theme.
