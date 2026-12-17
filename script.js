const select = selector => document.querySelector(selector);
const query = select('#query');
const results = select('.results');
const hourly = select('#hourly');
const daily = select('#daily');
const defaultPlace = { name: 'Hyderabad', country: 'India', latitude: 17.385, longitude: 78.4867 };
let place = defaultPlace;
let forecast = savedForecast;
let loading = false;
let saved = true;
let searchVersion = 0;
let locationVersion = 0;
let loadVersion = 0;
let debounce;
let unit = 'C';

function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch { /* Preferences are optional in private browsing. */ }
}

function degrees(celsius) {
  if (!Number.isFinite(celsius)) return '—';
  return Math.round(unit === 'C' ? celsius : celsius * 1.8 + 32) + '°';
}

function clock(time, short = false) {
  if (!time) return '—';
  const [hour, minute] = time.split('T')[1].split(':');
  return (hour % 12 || 12) + (short ? '' : ':' + minute) + (hour < 12 ? ' AM' : ' PM');
}

function dateText(time, options) {
  return new Date(time.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', options);
}

// WMO weather codes from Open-Meteo
function weather(code, day) {
  if (code == null) return ['Unavailable', ''];
  if (code === 0) return [day ? 'Sunny' : 'Clear', 'clear'];
  if (code === 1) return [day ? 'Mostly sunny' : 'Mostly clear', 'partly'];
  if (code === 2) return ['Partly cloudy', 'partly'];
  if (code === 3) return ['Overcast', 'cloud'];
  if (code <= 48) return ['Foggy', 'fog'];
  if (code <= 57) return ['Drizzle', 'drizzle'];
  if (code <= 67) return [code >= 66 ? 'Freezing rain' : 'Rain', 'rain'];
  if (code <= 77) return ['Snow', 'snow'];
  if (code <= 82) return ['Showers', 'rain'];
  if (code <= 86) return ['Snow showers', 'snow'];
  return ['Thunderstorms', 'storm'];
}

function icon(code, day) {
  const [label, type] = weather(code, day);
  const sky = day ? 'sun' : 'moon';
  let svg = '<use href="#cloud" y="-6"/>';
  if (type === 'clear') svg = '<use href="#' + sky + '"/>';
  if (type === 'partly' || type === 'cloud') {
    svg = type === 'partly'
      ? '<use href="#' + sky + '" width="36" height="36" x="13" y="-2"/>'
      : '<use href="#cloud" width="34" height="34" x="14" y="0"/>';
    svg += '<use href="#cloud" width="42" height="42" y="9"/>';
  }
  if (type === 'storm') svg += '<path fill="#ffc135" stroke="#f69d0a" d="M23 26h9l-7 9h5L17 47l4-10h-5Z"/>';
  if (type === 'fog') svg += '<path stroke="#7c9eb5" stroke-width="3" d="M5 29h31M14 36h28M8 42h24"/>';
  if (type === 'snow' || type === 'drizzle') svg += '<path stroke="#499bdd" stroke-width="4" d="M13 40h0m10 4h0m10-4h0"/>';
  if (type === 'rain') svg += '<path stroke="#368ddd" stroke-width="3" d="m16 38-2 5m11-5-3 8m12-8-2 5"/>';
  return '<svg class="weather-icon" role="img" aria-label="' + label + '" viewBox="0 0 48 48"><title>' + label + '</title>' + svg + '</svg>';
}

function airQuality(aqi) {
  const scales = [
    [50, 'Good', '#d9f6e7', '#176b4a'], [100, 'Moderate', '#fff2c6', '#885600'],
    [150, 'Elevated', '#ffead7', '#984110'], [200, 'Unhealthy', '#ffe3e1', '#9f292d'],
    [300, 'Very unhealthy', '#f5e5ff', '#643686'], [Infinity, 'Hazardous', '#f4d3df', '#721331']
  ];
  const rating = select('#rating');
  const available = Number.isFinite(aqi);
  select('#aqi').textContent = available ? Math.round(aqi) : '—';
  if (!available) {
    rating.textContent = '';
    rating.title = 'Air quality unavailable';
    return;
  }
  const [, label, background, color] = scales.find(([limit]) => aqi <= limit);
  rating.textContent = label;
  rating.title = label === 'Elevated' ? 'Unhealthy for sensitive groups' : label;
  rating.style.background = background;
  rating.style.color = color;
}

function daylight(time, rise, set) {
  select('#rise').textContent = clock(rise);
  select('#set').textContent = clock(set);
  const marker = select('#marker');
  const fraction = (Date.parse(time + 'Z') - Date.parse(rise + 'Z')) /
    (Date.parse(set + 'Z') - Date.parse(rise + 'Z'));
  // Parameterize the quadratic curve using local clock time.
  const visible = fraction >= 0 && fraction <= 1;
  marker.style.display = visible ? '' : 'none';
  if (visible) {
    marker.setAttribute('x', 40 + 240 * fraction - 18);
    marker.setAttribute('y', 83 - 254 * fraction * (1 - fraction) - 18);
  }
}

function render() {
  const { current, daily: days, hourly: hours } = forecast;
  const day = current.is_day === 1;
  const code = current.weather_code;
  const name = [place.name, place.country].filter(Boolean).join(', ');
  select('.hero').classList.toggle('night', !day);
  select('.hero').dataset.sky = weather(code, day)[1];
  select('#city').textContent = name;
  select('#date').textContent = dateText(current.time, {weekday:'long', month:'long', day:'numeric'}) + '  ·  ' + clock(current.time);
  select('#temp').textContent = degrees(current.temperature_2m);
  select('#condition').innerHTML = icon(code, day) + weather(code, day)[0];
  select('#high').textContent = degrees(days.temperature_2m_max[0]);
  select('#low').textContent = degrees(days.temperature_2m_min[0]);
  select('#high').setAttribute('aria-label', 'High ' + select('#high').textContent);
  select('#low').setAttribute('aria-label', 'Low ' + select('#low').textContent);
  select('#feels').textContent = degrees(current.apparent_temperature);
  select('#humidity').textContent = current.relative_humidity_2m == null ? '—' : current.relative_humidity_2m + '%';
  select('#wind').textContent = current.wind_speed_10m == null ? '—' : Math.round(current.wind_speed_10m);
  airQuality(forecast.aqi);
  daylight(current.time, days.sunrise[0], days.sunset[0]);

  let start = hours.time.findIndex(time => time.slice(0, 13) === current.time.slice(0, 13));
  start = Math.max(start, 0);
  hourly.innerHTML = hours.time.slice(start, start + 24).map((time, offset) => {
    const i = start + offset;
    const picture = offset ? icon(hours.weather_code[i], hours.is_day[i]) : icon(code, day);
    const temp = offset ? hours.temperature_2m[i] : current.temperature_2m;
    return '<li>' + (offset || saved ? clock(time, true) : 'Now') + picture + '<strong>' + degrees(temp) + '</strong></li>';
  }).join('');
  daily.innerHTML = days.time.map((time, i) => {
    const date = i === 0 && !saved ? 'Today' : dateText(time, {weekday:'short'});
    return '<li><span>' + date + '</span>' + icon(days.weather_code[i], true) +
      '<div><strong>' + degrees(days.temperature_2m_max[i]) + '</strong>' + degrees(days.temperature_2m_min[i]) + '</div></li>';
  }).join('');
  select('#source').textContent = (saved ? 'Saved forecast · ' : 'Updated · ') + current.time.replace('T', ' ');
  updateStatus();
  updateArrows();
}

function updateStatus() {
  const status = select('#status');
  status.hidden = !loading && !saved;
  status.textContent = loading ? 'Updating…' : saved ? 'Saved forecast' : '';
  select('#refresh').disabled = loading;
}
function message(text = '') {
  select('#message').hidden = !text;
  select('#message').textContent = text;
}

async function readJSON(url, params, signal) {
  const endpoint = new URL(url);
  endpoint.search = new URLSearchParams(params);
  const response = await fetch(endpoint, {signal});
  if (!response.ok) throw Error('Service unavailable');
  return response.json();
}

async function loadWeather(target, initial = false) {
  locationVersion++;
  const version = ++loadVersion;
  const originalQuery = query.value;
  message();
  loading = true;
  updateStatus();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  const coords = { latitude: target.latitude, longitude: target.longitude };
  const air = readJSON('https://air-quality-api.open-meteo.com/v1/air-quality',
    {...coords, current:'us_aqi'}, controller.signal).catch(() => null);
  try {
    const data = await readJSON('https://api.open-meteo.com/v1/forecast', {
      ...coords,
      current:'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
      hourly:'temperature_2m,weather_code,is_day',
      daily:'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
      timezone:'auto'
    }, controller.signal);
    if (version !== loadVersion) return;
    if (!data.current?.time || !data.daily?.time?.length || !data.hourly?.time?.length) throw Error('Missing weather data');
    place = target;
    forecast = data;
    saved = false;
    loading = false;
    if (!initial && query.value === originalQuery) query.value = '';
    render();
    hourly.scrollLeft = 0;
    const airData = await air;
    if (version !== loadVersion) return;
    forecast.aqi = airData?.current?.us_aqi;
    if (target === defaultPlace) preference('hyderabad', JSON.stringify(forecast));
    airQuality(forecast.aqi);
  } catch {
    if (version !== loadVersion) return;
    if (!initial) message('Couldn’t load live weather. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
    controller.abort();
    if (version === loadVersion) {
      loading = false;
      updateStatus();
    }
  }
}

function closeResults() {
  clearTimeout(debounce);
  searchVersion++;
  results.hidden = true;
  results.replaceChildren();
}

function showResult(text) {
  const p = document.createElement('p');
  p.textContent = text;
  results.replaceChildren(p);
  results.hidden = false;
}

let postalIndex;
function loadPostalIndex() {
  if (!postalIndex) {
    postalIndex = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'pins.js';
      script.onload = () => resolve(window.pinDistricts);
      script.onerror = () => {
        postalIndex = null;
        reject(Error('PIN index unavailable'));
      };
      document.head.append(script);
    });
  }
  return postalIndex;
}

async function findPlaces(value, signal) {
  if (/^[1-9]\d{5}$/.test(value)) {
    const match = (await loadPostalIndex())[value];
    if (match) {
      const [name, admin1, latitude, longitude] = match;
      return [{ name, admin1, latitude, longitude, country:'India' }];
    }
  }
  const [name, ...region] = value.split(',').map(part => part.trim());
  const data = await readJSON('https://geocoding-api.open-meteo.com/v1/search', {name, count:region.length ? 25 : 6}, signal);
  return (data.results || []).filter(p => region.every(term =>
    [p.admin1, p.country, p.country_code].some(field => field?.toLowerCase().includes(term.toLowerCase()))
  )).slice(0, 6);
}

async function search(submit) {
  closeResults();
  const value = query.value.trim();
  if (value.length < 2) {
    if (submit) showResult('Enter at least two characters.');
    return;
  }
  const version = searchVersion;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  showResult('Searching…');
  try {
    const matches = await findPlaces(value, controller.signal);
    if (version !== searchVersion) return;
    if (!matches.length) return showResult('No matches. Check the city or PIN code and try again.');
    if (submit) {
      closeResults();
      return loadWeather(matches[0]);
    }
    results.replaceChildren();
    for (const match of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = [...new Set([match.name,match.admin1,match.country].filter(Boolean))].join(', ');
      button.onclick = () => { closeResults(); query.focus(); loadWeather(match); };
      results.append(button);
    }
  } catch {
    if (version === searchVersion) showResult('Search is unavailable. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
  }
}

select('form').onsubmit = event => { event.preventDefault(); search(true); };
query.oninput = () => {
  locationVersion++;
  closeResults();
  message();
  if (query.value.trim().length >= 2) debounce = setTimeout(() => search(false), 320);
};
select('form').onkeydown = event => {
  if (event.key === 'Escape') { closeResults(); query.focus(); }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    const buttons = [query, ...results.querySelectorAll('button')];
    if (buttons.length === 1) return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus();
  }
};
for (const event of ['pointerdown','focusin']) {
  document.addEventListener(event, e => { if (!e.target.closest('form')) closeResults(); });
}

select('#locate').onclick = () => {
  closeResults();
  if (!navigator.geolocation) return message('Location is unavailable. Search for a city or PIN code instead.');
  const version = ++locationVersion;
  message('Finding your location…');
  navigator.geolocation.getCurrentPosition(({coords}) => {
    if (version !== locationVersion) return;
    loadWeather({name:'Current location', latitude:coords.latitude.toFixed(4), longitude:coords.longitude.toFixed(4)});
  }, () => {
    if (version === locationVersion) message('Unable to access your location. Allow location access or search for a city.');
  }, {timeout:10000, maximumAge:300000});
};

function changeUnit(next) {
  unit = next;
  document.querySelectorAll('[data-unit]').forEach(button =>
    button.setAttribute('aria-pressed', button.dataset.unit === unit));
  render();
}
document.querySelectorAll('[data-unit]').forEach(button => button.onclick = () => {
  changeUnit(button.dataset.unit);
  preference('unit', unit);
});
function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  select('#theme').setAttribute('aria-pressed', dark);
  select('#theme').title = dark ? 'Light mode' : 'Dark mode';
}
select('#theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  setTheme(dark);
  preference('theme', dark ? 'dark' : 'light');
};

function updateArrows() {
  select('#back').disabled = hourly.scrollLeft < 2;
  select('#next').disabled = hourly.scrollLeft + hourly.clientWidth >= hourly.scrollWidth - 2;
}
function scrollHours(direction) {
  hourly.scrollBy({
    left:direction * (hourly.clientWidth + 8),
    behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  });
}
hourly.onscroll = updateArrows;
window.addEventListener('resize', updateArrows);
select('#next').onclick = () => scrollHours(1);
select('#back').onclick = () => scrollHours(-1);
select('#refresh').onclick = () => loadWeather(place);
// Only the default city is cached. Device coordinates and search history stay private.
try {
  const cached = JSON.parse(preference('hyderabad'));
  if (cached?.current?.time && cached.daily?.time && cached.hourly?.time) {
    forecast = cached;
  }
} catch { /* The included snapshot is available if storage is unreadable. */ }
setTheme(preference('theme') === 'dark');
changeUnit(preference('unit') === 'F' ? 'F' : 'C');
loadWeather(place, true);
