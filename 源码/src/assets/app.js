/* ================= 天幕 SKYVEIL · 逻辑层 ================= */
import { createStage, kindOf, KIND_CN } from './fx.js';
import { openColorPicker } from './color-picker.js';
import { SELF_PALETTES } from './palettes.js';

window.addEventListener('error', (e) => {
  document.title = 'ERR ' + (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '');
  __fail('ERR ' + (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '') + ' ' + (e.error && e.error.stack || ''));
});
window.addEventListener('unhandledrejection', (e) => {
  document.title = 'REJ ' + ((e.reason && e.reason.message) || e.reason);
  __fail('REJ ' + ((e.reason && e.reason.stack) || e.reason));
});
function __fail(msg) {
  const d = document.createElement('pre');
  d.style.cssText = 'position:fixed;left:16px;right:16px;top:90px;z-index:9999;background:rgba(60,0,0,.92);color:#ffb4b4;font:11px/1.5 Consolas,monospace;padding:10px;border:1px solid #a44;border-radius:8px;white-space:pre-wrap;max-height:60vh;overflow:auto';
  d.textContent = msg;
  document.body.appendChild(d);
}

/* ---------------- 基础工具 ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const pad = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round = (v) => (v == null || isNaN(v) ? null : Math.round(v));

const LS = {
  get(k, d) { try { const v = localStorage.getItem('skyveil.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('skyveil.' + k, JSON.stringify(v)); } catch {} },
};

/* ---------------- 城市表 ---------------- */
const BUILTIN = [
  { name: '大余县', admin: '江西省赣州市', lat: 25.3967, lon: 114.3575, code: '101240705' },
  { name: '赣州市', admin: '江西省', lat: 25.8311, lon: 114.9348, code: '101240701' },
  { name: '南昌市', admin: '江西省', lat: 28.6820, lon: 115.8579, code: '101240101' },
  { name: '上海市', admin: '上海市', lat: 31.2304, lon: 121.4737, code: '101020100' },
  { name: '北京市', admin: '北京市', lat: 39.9042, lon: 116.4074, code: '101010100' },
  { name: '广州市', admin: '广东省', lat: 23.1291, lon: 113.2644, code: '101280101' },
  { name: '深圳市', admin: '广东省', lat: 22.5431, lon: 114.0579, code: '101280601' },
  { name: '杭州市', admin: '浙江省', lat: 30.2741, lon: 120.1551, code: '101210101' },
  { name: '成都市', admin: '四川省', lat: 30.5728, lon: 104.0668, code: '101270101' },
  { name: '武汉市', admin: '湖北省', lat: 30.5928, lon: 114.3055, code: '101200101' },
  { name: '西安市', admin: '陕西省', lat: 34.3416, lon: 108.9398, code: '101110101' },
  { name: '重庆市', admin: '重庆市', lat: 29.5630, lon: 106.5516, code: '101040100' },
  { name: '南京市', admin: '江苏省', lat: 32.0603, lon: 118.7969, code: '101190101' },
  { name: '长沙市', admin: '湖南省', lat: 28.2282, lon: 112.9388, code: '101250101' },
  { name: '厦门市', admin: '福建省', lat: 24.4798, lon: 118.0894, code: '101230201' },
  { name: '青岛市', admin: '山东省', lat: 36.0671, lon: 120.3826, code: '101120201' },
  { name: '哈尔滨市', admin: '黑龙江省', lat: 45.8038, lon: 126.5349, code: '101050101' },
  { name: '昆明市', admin: '云南省', lat: 25.0389, lon: 102.7183, code: '101290101' },
  { name: '乌鲁木齐市', admin: '新疆', lat: 43.8256, lon: 87.6168, code: '101130101' },
  { name: '拉萨市', admin: '西藏', lat: 29.6520, lon: 91.1721, code: '101140101' },
];

const DEFAULT_STATE = {
  cities: [BUILTIN[0], BUILTIN[3], BUILTIN[5]],
  cityIdx: 0,
  src: 'open-meteo',
  unit: 'c',
  clock: '24',
  fx: 'mid',
  auto: 15,
  customAccent: '',
};

const state = Object.assign({}, DEFAULT_STATE, {
  cities: LS.get('cities', DEFAULT_STATE.cities),
  cityIdx: LS.get('cityIdx', 0),
  src: LS.get('src', 'open-meteo'),
  unit: LS.get('unit', 'c'),
  clock: LS.get('clock', '24'),
  fx: LS.get('fx', 'mid'),
  auto: LS.get('auto', 15),
  customAccent: LS.get('customAccent', ''),
});
state.cities = state.cities.filter((c) => c && c.lat != null);
if (!state.cities.length) state.cities = DEFAULT_STATE.cities.slice();
state.cityIdx = clamp(state.cityIdx || 0, 0, state.cities.length - 1);

const city = () => state.cities[state.cityIdx];

/* ---------------- 自定义强调色 ---------------- */
function hexToRgbLocal(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function applyAccent() {
  const root = document.documentElement;
  if (state.customAccent) {
    const rgb = hexToRgbLocal(state.customAccent);
    root.style.setProperty('--accent', state.customAccent);
    if (rgb) root.style.setProperty('--accent-soft', `rgba(${rgb.r},${rgb.g},${rgb.b},.18)`);
  } else {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-soft');
  }
  syncAccentUI();
}
function syncAccentUI() {
  const dot = $('#accentDot');
  const text = $('#accentText');
  const reset = $('#accentReset');
  if (dot) dot.style.background = state.customAccent || 'var(--accent)';
  if (text) text.textContent = state.customAccent ? state.customAccent.toUpperCase() : '跟随主题';
  if (reset) reset.hidden = !state.customAccent;
}
function openAccentPicker() {
  const initial = state.customAccent || getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#8fd2ff';
  openColorPicker({
    color: initial,
    alpha: 1,
    theme: 'dark',
    showAlpha: false,
    title: '自定义强调色',
    subtitle: '用于图标、图表、选中态和高亮',
    presets: SELF_PALETTES,
    presetTitle: '自研色板 · 89 色',
    onApply: ({ hex }) => {
      state.customAccent = hex;
      LS.set('customAccent', hex);
      applyAccent();
    },
  });
}

/* ---------------- 天气图标 ---------------- */
function icon(kind, isDay, size) {
  const s = size || 24;
  const sun = `<circle cx="12" cy="12" r="4.1" fill="var(--accent)" stroke="none" opacity=".95"/>` +
    `<g stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" opacity=".9">` +
    `<path d="M12 3.4v2M12 18.6v2M3.4 12h2M18.6 12h2M5.9 5.9l1.4 1.4M16.7 16.7l1.4 1.4M18.1 5.9l-1.4 1.4M7.3 16.7l-1.4 1.4"/></g>`;
  const moon = `<path d="M15.6 4.3a8 8 0 1 0 4.1 11.4A7 7 0 0 1 15.6 4.3Z" fill="var(--accent)" stroke="none" opacity=".92"/>`;
  const cloud = `<path d="M7.2 18h9.4a3.1 3.1 0 0 0 .3-6.2 4.6 4.6 0 0 0-8.8-1A3.6 3.6 0 0 0 7.2 18Z" fill="rgba(255,255,255,.88)" stroke="none"/>`;
  const cloudSoft = `<path d="M7.4 17.4h9a2.9 2.9 0 0 0 .2-5.8 4.4 4.4 0 0 0-8.4-1A3.4 3.4 0 0 0 7.4 17.4Z" fill="rgba(255,255,255,.92)" stroke="none"/>`;
  const drops = `<g stroke="var(--accent)" stroke-width="1.7" stroke-linecap="round">` +
    `<path d="M8.6 20.4l-.9 1.7M12 20.4l-.9 1.7M15.4 20.4l-.9 1.7"/></g>`;
  const snow = `<g stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round">` +
    `<path d="M8.4 20.6v2M7.5 21.2l1.8.6M9.3 21.2l-1.8.6M15.6 20.6v2M14.7 21.2l1.8.6M16.5 21.2l-1.8.6"/></g>`;
  const bolt = `<path d="M12.6 19.4h2.1l-1.9 3.2 1.1-2.3h-1.7Z" fill="var(--accent)" stroke="none"/>` +
    `<path d="M13 19.4l-1.2 3.1h1.9l-1.2 2.3" stroke="var(--accent)" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`;
  const fogLines = `<g stroke="rgba(255,255,255,.8)" stroke-width="1.7" stroke-linecap="round"><path d="M5 20.6h14M7 23h10"/></g>`;

  let body = '';
  switch (kind) {
    case 'clear': body = isDay ? sun : moon; break;
    case 'mostly': body = (isDay ? sun : moon) + `<path d="M6.6 17.6h8.2a2.7 2.7 0 0 0 .2-5.4 4.1 4.1 0 0 0-7.8-.9 3.2 3.2 0 0 0-.6 6.3Z" fill="rgba(255,255,255,.85)" stroke="none"/>`; break;
    case 'partly': body = (isDay ? `<circle cx="16.4" cy="7.4" r="3.4" fill="var(--accent)"/>` : `<path d="M17.4 4.6a6.4 6.4 0 1 0 3.2 9A5.6 5.6 0 0 1 17.4 4.6Z" fill="var(--accent)"/>`) + cloudSoft; break;
    case 'cloudy': body = cloud; break;
    case 'fog': body = `<path d="M7.4 14.4h9a2.9 2.9 0 0 0 .2-5.8 4.4 4.4 0 0 0-8.4-1A3.4 3.4 0 0 0 7.4 14.4Z" fill="rgba(255,255,255,.85)" stroke="none"/>` + fogLines; break;
    case 'drizzle': body = cloudSoft + `<g stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round"><path d="M10 20v1.4M14.4 20v1.4"/></g>`; break;
    case 'rain': body = cloudSoft + drops; break;
    case 'sleet': body = cloudSoft + drops + snow; break;
    case 'snow': body = cloudSoft + snow; break;
    case 'thunder': body = cloudSoft + bolt; break;
    default: body = cloud;
  }
  return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none">${body}</svg>`;
}

/* ---------------- 取数 ---------------- */
function hostObj(name) {
  const wv = window.chrome && window.chrome.webview && window.chrome.webview.hostObjects;
  return wv ? wv[name] : null;
}
async function httpText(url) {
  const net = hostObj('net');
  if (net) {
    let txt = '';
    try { txt = await net.Get(String(url)); } catch (e) { throw new Error('取数失败：' + ((e && e.message) || '宿主异常')); }
    const m = /^\s*\{\s*"__error"\s*:\s*"([^"]*)"/.exec(txt || '');
    if (m) throw new Error(m[1] || '网络异常');
    return txt;
  }
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}
const httpJSON = async (u) => JSON.parse(await httpText(u));

/* ---- Open-Meteo ---- */
async function fetchOpenMeteo(c) {
  const p = new URLSearchParams({
    latitude: c.lat, longitude: c.lon,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly: 'temperature_2m,weather_code,precipitation_probability,precipitation,is_day,visibility,dew_point_2m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,sunshine_duration',
    timezone: 'auto', forecast_days: '15', wind_speed_unit: 'kmh',
  });
  const w = await httpJSON('https://api.open-meteo.com/v1/forecast?' + p);
  const air = await fetchAir(c).catch(() => null);
  const cur = w.current || {};
  const hr = w.hourly || {};
  const nowH = new Date();
  let idx = (hr.time || []).findIndex((s) => new Date(s) >= new Date(nowH.getFullYear(), nowH.getMonth(), nowH.getDate(), nowH.getHours()));
  if (idx < 0) idx = 0;
  const hourly = (hr.time || []).slice(idx, idx + 72).map((s, i) => ({
    time: s,
    temp: hr.temperature_2m[idx + i],
    code: hr.weather_code[idx + i],
    pop: hr.precipitation_probability[idx + i] || 0,
    precip: hr.precipitation[idx + i] || 0,
    isDay: hr.is_day ? !!hr.is_day[idx + i] : true,
    vis: hr.visibility ? hr.visibility[idx + i] : null,
    dew: hr.dew_point_2m ? hr.dew_point_2m[idx + i] : null,
  }));
  const d = w.daily || {};
  const daily = (d.time || []).map((s, i) => ({
    date: s, code: d.weather_code[i], hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i],
    pop: d.precipitation_probability_max ? d.precipitation_probability_max[i] : 0,
    precipSum: d.precipitation_sum ? d.precipitation_sum[i] : 0,
    uv: d.uv_index_max ? d.uv_index_max[i] : null,
    sunrise: d.sunrise ? d.sunrise[i] : null, sunset: d.sunset ? d.sunset[i] : null,
    windMax: d.wind_speed_10m_max ? d.wind_speed_10m_max[i] : null,
    gustMax: d.wind_gusts_10m_max ? d.wind_gusts_10m_max[i] : null,
    sunDur: d.sunshine_duration ? d.sunshine_duration[i] : null,
  }));
  return {
    src: 'open-meteo', updated: new Date(),
    temp: cur.temperature_2m, feels: cur.apparent_temperature, code: cur.weather_code,
    isDay: cur.is_day == null ? true : !!cur.is_day,
    hi: daily[0] && daily[0].hi, lo: daily[0] && daily[0].lo,
    humidity: cur.relative_humidity_2m, pressure: cur.pressure_msl,
    windSpeed: cur.wind_speed_10m, windDeg: cur.wind_direction_10m, gust: cur.wind_gusts_10m,
    precip: cur.precipitation, cloud: cur.cloud_cover,
    visibility: hourly[0] && hourly[0].vis, dew: hourly[0] && hourly[0].dew,
    uv: daily[0] && daily[0].uv, sunrise: daily[0] && daily[0].sunrise, sunset: daily[0] && daily[0].sunset,
    sunDur: daily[0] && daily[0].sunDur,
    hourly, daily,
    air: normalizeAir(air),
  };
}

async function fetchAir(c) {
  const q = new URLSearchParams({
    latitude: c.lat, longitude: c.lon,
    current: 'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide', timezone: 'auto',
  });
  return httpJSON('https://air-quality-api.open-meteo.com/v1/air-quality?' + q);
}

function normalizeAir(air) {
  if (!air || !air.current) return null;
  const c = air.current;
  const parts = { 'PM2.5': c.pm2_5, PM10: c.pm10, 'O₃': c.ozone, 'NO₂': c.nitrogen_dioxide, 'SO₂': c.sulphur_dioxide };
  let pk = 'PM2.5', pv = -1;
  Object.keys(parts).forEach((k) => { if (parts[k] > pv) { pv = parts[k]; pk = k; } });
  return { aqi: c.us_aqi, pm25: c.pm2_5, pm10: c.pm10, primary: pk };
}

/* ---- MET Norway ---- */
const MET_SYM = {
  clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45,
  lightrain: 61, rain: 63, heavyrain: 65, lightrainshowers: 80, rainshowers: 81, heavyrainshowers: 82,
  lightsleet: 66, sleet: 66, heavysleet: 67, lightsnow: 71, snow: 73, heavysnow: 75,
  lightsnowshowers: 85, snowshowers: 86, heavysnowshowers: 86,
  lightrainandthunder: 95, rainandthunder: 95, heavyrainandthunder: 95, sleetandthunder: 96, snowandthunder: 95,
  rainshowersandthunder: 95, heavyrainshowersandthunder: 95, snowshowersandthunder: 95,
  partlycloudyandthunder: 95, cloudyandthunder: 95, fairandthunder: 95,
};
const metCode = (sym) => {
  const k = String(sym || '').replace(/_(day|night|polartwilight)$/, '');
  return MET_SYM[k] == null ? 3 : MET_SYM[k];
};

async function fetchMetNo(c) {
  const j = await httpJSON('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' +
    Number(c.lat).toFixed(4) + '&lon=' + Number(c.lon).toFixed(4));
  const ts = (j && j.properties && j.properties.timeseries) || [];
  if (!ts.length) throw new Error('挪威气象局没有返回数据');
  const rows = ts.map((e) => {
    const det = (e.data && e.data.instant && e.data.instant.details) || {};
    const n1 = (e.data && e.data.next_1_hours) || {};
    const n6 = (e.data && e.data.next_6_hours) || {};
    return {
      t: new Date(e.time), temp: det.air_temperature, hum: det.relative_humidity,
      press: det.air_pressure_at_sea_level, wind: det.wind_speed * 3.6,
      deg: det.wind_from_direction, cloud: det.cloud_area_fraction,
      code: metCode((n1.summary && n1.summary.symbol_code) || (n6.summary && n6.summary.symbol_code)),
      precip: (n1.details && n1.details.precipitation_amount) || 0,
      pop: (n6.details && n6.details.probability_of_precipitation) || (n1.details && n1.details.probability_of_precipitation) || 0,
    };
  });
  const now = new Date();
  let i0 = rows.findIndex((r) => r.t >= new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours()));
  if (i0 < 0) i0 = 0;
  const cur = rows[i0];
  const hourly = rows.slice(i0, i0 + 72).map((r) => ({
    time: localISO(r.t), temp: r.temp, code: r.code, pop: r.pop, precip: r.precip,
    isDay: r.t.getHours() >= 7 && r.t.getHours() < 18, vis: null, dew: null,
  }));
  const byDay = new Map();
  rows.slice(i0).forEach((r) => {
    const k = localISO(r.t).slice(0, 10);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(r);
  });
  const daily = Array.from(byDay.entries()).slice(0, 15).map(([date, arr]) => {
    const hi = Math.max(...arr.map((r) => r.temp));
    const lo = Math.min(...arr.map((r) => r.temp));
    const mid = arr[Math.floor(arr.length / 2)];
    return {
      date, code: mid.code, hi, lo,
      pop: Math.max(...arr.map((r) => r.pop || 0)),
      precipSum: arr.reduce((a, r) => a + (r.precip || 0), 0),
      uv: null, sunrise: null, sunset: null,
      windMax: Math.max(...arr.map((r) => r.wind || 0)), gustMax: null, sunDur: null,
    };
  });
  const air = await fetchAir(c).catch(() => null);
  return {
    src: 'metno', updated: new Date(),
    temp: cur.temp, feels: cur.temp, code: cur.code,
    isDay: now.getHours() >= 7 && now.getHours() < 18,
    hi: daily[0] && daily[0].hi, lo: daily[0] && daily[0].lo,
    humidity: cur.hum, pressure: cur.press, windSpeed: cur.wind, windDeg: cur.deg,
    gust: cur.wind * 1.4, precip: cur.precip, cloud: cur.cloud,
    visibility: null, dew: null, uv: null, sunrise: null, sunset: null, sunDur: null,
    hourly, daily, air: normalizeAir(air),
  };
}

const localISO = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
  'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());

/* ---- 中国天气网（itboy 代理） ---- */
function parseCNNum(s) {
  if (s == null) return null;
  const m = String(s).match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}
async function fetchCN(c) {
  if (!c.code) throw new Error('这个城市没有国内编码');
  const bridge = hostObj('cnweather');
  const txt = bridge ? await bridge.Fetch(String(c.code))
    : await httpText('http://t.weather.itboy.net/api/weather/city/' + c.code);
  const j = JSON.parse(txt);
  if (!j || String(j.status) !== '200' || !j.data) throw new Error((j && j.message) || '中国天气网返回异常');
  const d = j.data;
  const list = (d.forecast || []).map((f) => ({
    date: f.ymd, code: kindToCode(f.type), hi: parseCNNum(f.high), lo: parseCNNum(f.low),
    pop: 0, precipSum: 0, uv: null, sunrise: f.sunrise, sunset: f.sunset,
    windMax: null, gustMax: null, sunDur: null, type: f.type, fx: f.fx, fl: f.fl, aqi: f.aqi,
  }));
  const curTemp = parseCNNum(d.wendu);
  const code = list[0] ? list[0].code : 1;
  // 逐小时：由当天最高最低做正弦插值（该源无小时数据）
  const now = new Date();
  const hi = list[0] ? list[0].hi : curTemp + 3, lo = list[0] ? list[0].lo : curTemp - 4;
  const hourly = [];
  for (let i = 0; i < 48; i++) {
    const tt = new Date(now.getTime() + i * 3600e3);
    const h = tt.getHours();
    const phase = (h - 4 + 24) % 24 / 24;
    const temp = lo + (hi - lo) * (Math.sin(phase * Math.PI * 2 - Math.PI / 2) * .5 + .5);
    hourly.push({
      time: localISO(tt), temp: Math.round(temp * 10) / 10, code,
      pop: 0, precip: 0, isDay: h >= 7 && h < 18, vis: null, dew: null,
    });
  }
  const air = await fetchAir(c).catch(() => null);
  const aqiCN = parseCNNum(d.pm25);
  return {
    src: 'cn', updated: new Date(d.time ? d.time.replace(/\//g, '-') : Date.now()),
    temp: curTemp, feels: curTemp, code, isDay: now.getHours() >= 7 && now.getHours() < 18,
    hi, lo, humidity: parseCNNum(d.shidu), pressure: null,
    windSpeed: parseCNNum(list[0] && list[0].fl ? String(list[0].fl).replace(/[^\d.]/g, '') : null),
    windDeg: null, gust: null, precip: null, cloud: null,
    visibility: null, dew: null, uv: null,
    sunrise: list[0] && list[0].sunrise, sunset: list[0] && list[0].sunset, sunDur: null,
    hourly, daily: list,
    air: normalizeAir(air) || (aqiCN ? { aqi: aqiCN, pm25: aqiCN, pm10: null, primary: 'PM2.5' } : null),
  };
}
function kindToCode(type) {
  const s = String(type || '');
  if (/雷/.test(s)) return 95;
  if (/暴雨|大雨/.test(s)) return 65;
  if (/雨夹雪/.test(s)) return 66;
  if (/雪/.test(s)) return 73;
  if (/雨/.test(s)) return 61;
  if (/雾|霾/.test(s)) return 45;
  if (/阴/.test(s)) return 3;
  if (/多云/.test(s)) return 2;
  if (/晴/.test(s)) return 1;
  return 3;
}

const SOURCES = [
  { id: 'open-meteo', name: 'Open-Meteo', desc: '欧洲开放气象模型 · 小时级 + 15 天 + 空气质量', badge: '推荐', fn: fetchOpenMeteo },
  { id: 'metno', name: '挪威气象局', desc: 'MET Norway 官方接口 · 高纬度表现好', badge: '官方', fn: fetchMetNo },
  { id: 'cn', name: '中国天气网', desc: '国内数据 · 生活提示与预警措辞更贴近本地', badge: '国内', fn: fetchCN },
];

async function loadWeather() {
  const c = city();
  const order = [state.src].concat(SOURCES.map((s) => s.id).filter((x) => x !== state.src));
  let lastErr = null;
  for (const id of order) {
    const src = SOURCES.find((s) => s.id === id);
    if (!src) continue;
    try {
      const m = await src.fn(c);
      if (m && m.temp != null) {
        m.loadedFrom = id;
        return m;
      }
      throw new Error('数据为空');
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('取数失败');
}

/* ---------------- 展示格式化 ---------------- */
const toU = (v) => (v == null ? null : state.unit === 'f' ? v * 9 / 5 + 32 : v);
const T = (v) => (v == null ? '--' : Math.round(toU(v)) + '°');
const TN = (v) => (v == null ? '--' : Math.round(toU(v)));
const clockTxt = (d) => {
  if (!d) return '--:--';
  const h = d.getHours(), m = d.getMinutes();
  if (state.clock === '12') return (h % 12 === 0 ? 12 : h % 12) + ':' + pad(m) + (h < 12 ? ' AM' : ' PM');
  return pad(h) + ':' + pad(m);
};
const hourTxt = (date) => {
  const h = date.getHours();
  if (state.clock === '12') return (h % 12 === 0 ? 12 : h % 12) + (h < 12 ? 'a' : 'p');
  return pad(h) + '时';
};
/* 把 "07:06" / ISO 时间串统一解析成小时小数，非法返回 null */
const hourOf = (v) => {
  if (v == null) return null;
  const s = String(v);
  const m = s.match(/(\d{1,2}):(\d{2})/);
  if (m) {
    const h = +m[1] + (+m[2]) / 60;
    return Number.isFinite(h) ? h : null;
  }
  const d = new Date(s);
  const h2 = d.getHours() + d.getMinutes() / 60;
  return Number.isFinite(h2) ? h2 : null;
};
const hhmm = (v) => {
  if (v == null) return '—';
  const m = String(v).match(/(\d{1,2}):(\d{2})/);
  if (m) return pad(+m[1]) + ':' + m[2];
  const h = hourOf(v);
  if (h == null) return '—';
  return pad(Math.floor(h)) + ':' + pad(Math.round((h % 1) * 60));
};

const dirName = (deg) => {
  if (deg == null) return '—';
  const names = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  return names[Math.round(((deg % 360) / 45)) % 8] + '风';
};
const aqiLevel = (v) => {
  if (v == null) return { label: '—', color: '#8aa0b8', tip: '暂无空气质量数据' };
  if (v <= 50) return { label: '优', color: '#5fe0a8', tip: '空气很好，适合户外活动' };
  if (v <= 100) return { label: '良', color: '#a8e05f', tip: '空气可接受，敏感人群注意' };
  if (v <= 150) return { label: '轻度', color: '#ffd166', tip: '敏感人群减少户外剧烈运动' };
  if (v <= 200) return { label: '中度', color: '#ff9f4a', tip: '建议佩戴口罩，减少户外时间' };
  if (v <= 300) return { label: '重度', color: '#ff6b6b', tip: '尽量留在室内，关好门窗' };
  return { label: '严重', color: '#c084fc', tip: '避免户外活动' };
};
const uvLevel = (v) => {
  if (v == null) return '—';
  if (v < 3) return '弱';
  if (v < 6) return '中等';
  if (v < 8) return '强';
  if (v < 11) return '很强';
  return '极强';
};

/* ---------------- 渲染 ---------------- */
let model = null;
let stage = null;
let hourSpan = 24;

function renderAll() {
  if (!model) return;
  const m = model;
  const kind = kindOf(m.code);
  const now = new Date();

  // 舞台
  const riseH = hourOf(m.sunrise);
  const setH = hourOf(m.sunset);
  const hourNow = m._hour != null ? m._hour : now.getHours() + now.getMinutes() / 60;
  stage.setWeather({
    code: m.code, temp: m.temp, cloud: m.cloud, precip: m.precip || 0,
    wind: m.windSpeed || 0, windDeg: m.windDeg == null ? 180 : m.windDeg,
    hour: hourNow,
    rise: riseH == null ? 6.2 : riseH,
    set: setH == null ? 18.4 : setH,
    isDay: m.isDay,
  });

  // 顶栏
  $('#cityName').textContent = city().name;
  $('#sceneTag').textContent = (m.isDay ? '白昼' : '夜间') + ' · ' + (KIND_CN[kind] || '—');
  $('#srcName').textContent = (SOURCES.find((s) => s.id === m.loadedFrom) || {}).name || m.loadedFrom;
  $('#srcDot').className = 'dot' + (m.loadedFrom === state.src ? '' : ' warn');

  // 当前
  $('#tNow').textContent = TN(m.temp);
  $('#condTxt').textContent = KIND_CN[kind] || '—';
  $('#condIcon').innerHTML = icon(kind, m.isDay, 26);
  $('#metaLine').textContent = `体感 ${T(m.feels)} · 最高 ${T(m.hi)} / 最低 ${T(m.lo)}`;
  $('#mWind').textContent = m.windSpeed == null ? '--' : Math.round(m.windSpeed);
  $('#mHum').textContent = m.humidity == null ? '--' : Math.round(m.humidity);
  $('#mPop').textContent = m.hourly && m.hourly[0] ? Math.round(m.hourly[0].pop || 0) : '--';
  $('#mUv').textContent = m.uv == null ? '--' : Math.round(m.uv);
  $('#mUvTxt').textContent = uvLevel(m.uv);

  // 空气质量
  const a = aqiLevel(m.air && m.air.aqi);
  $('#aqiVal').textContent = m.air && m.air.aqi != null ? Math.round(m.air.aqi) : '--';
  $('#aqiLabel').textContent = a.label;
  $('#aqiTip').textContent = a.tip;
  $('#pm25').textContent = m.air && m.air.pm25 != null ? m.air.pm25.toFixed(1) : '--';
  $('#pm10').textContent = m.air && m.air.pm10 != null ? m.air.pm10.toFixed(1) : '--';
  $('#pollutant').textContent = (m.air && m.air.primary) || '—';
  $('#aqiSrc').textContent = m.air ? '美标 AQI' : '无数据';
  const C = 2 * Math.PI * 50;
  const pct = clamp((m.air && m.air.aqi ? m.air.aqi : 0) / 300, 0, 1);
  const ring = $('#aqiRing');
  ring.style.stroke = a.color;
  ring.style.strokeDasharray = String(C);
  ring.style.strokeDashoffset = String(C * (1 - Math.max(.02, pct)));

  // 日出日落
  const sr = m.sunrise ? new Date(m.sunrise) : null;
  const ss = m.sunset ? new Date(m.sunset) : null;
  const srOk = sr && !isNaN(sr.getTime()) ? sr : null;
  const ssOk = ss && !isNaN(ss.getTime()) ? ss : null;
  $('#sunRise').textContent = srOk ? clockTxt(sr) : hhmm(m.sunrise);
  $('#sunSet').textContent = ssOk ? clockTxt(ss) : hhmm(m.sunset);
  if (srOk && ssOk) {
    const len = (ssOk - srOk) / 3600e3;
    $('#dayLen').textContent = `白昼 ${Math.floor(len)}h ${Math.round((len % 1) * 60)}m`;
    const p = clamp((now - srOk) / (ssOk - srOk), 0, 1);
    const ang = Math.PI * p;
    const cx = 120 - Math.cos(ang) * 106, cy = 39 - Math.sin(ang) * 32;
    const dot = $('#sunDot');
    dot.setAttribute('cx', cx.toFixed(1));
    dot.setAttribute('cy', cy.toFixed(1));
    dot.setAttribute('fill', now < srOk || now > ssOk ? 'rgba(255,255,255,.34)' : (m.isDay ? '#ffe6a8' : '#b9c9e6'));
    dot.setAttribute('r', now < srOk || now > ssOk ? 3.6 : 5);
  } else {
    const rh = hourOf(m.sunrise), sh = hourOf(m.sunset);
    if (rh != null && sh != null) {
      const len = Math.max(0, sh - rh);
      $('#dayLen').textContent = `白昼 ${Math.floor(len)}h ${Math.round((len % 1) * 60)}m`;
      const p = clamp((now.getHours() + now.getMinutes() / 60 - rh) / Math.max(.1, sh - rh), 0, 1);
      const ang = Math.PI * p;
      const dot = $('#sunDot');
      dot.setAttribute('cx', (120 - Math.cos(ang) * 106).toFixed(1));
      dot.setAttribute('cy', (39 - Math.sin(ang) * 32).toFixed(1));
      dot.setAttribute('fill', '#ffe6a8');
      dot.setAttribute('r', 5);
    } else {
      $('#dayLen').textContent = '—';
      const dot = $('#sunDot');
      dot.setAttribute('cx', '120');
      dot.setAttribute('cy', '39');
      dot.setAttribute('fill', 'rgba(255,255,255,.34)');
      dot.setAttribute('r', 3.6);
    }
  }

  // 风
  $('#windSpd').textContent = m.windSpeed == null ? '--' : Math.round(m.windSpeed);
  $('#windGust').textContent = m.gust == null ? '--' : Math.round(m.gust);
  $('#windDeg').textContent = m.windDeg == null ? '--' : Math.round(m.windDeg);
  $('#windName').textContent = dirName(m.windDeg);
  $('#windArrow').style.transform = `rotate(${m.windDeg == null ? 0 : m.windDeg + 180}deg)`;

  // 更多
  $('#sDew').textContent = T(m.dew);
  $('#sPress').textContent = m.pressure == null ? '--' : Math.round(m.pressure) + 'hPa';
  $('#sVis').textContent = m.visibility == null ? '--' : (m.visibility / 1000).toFixed(1) + 'km';
  $('#sCloud').textContent = m.cloud == null ? '--' : Math.round(m.cloud) + '%';
  $('#sPrecip').textContent = m.precip == null ? '--' : m.precip.toFixed(1) + 'mm';
  $('#sSun').textContent = m.sunDur == null ? '--' : (m.sunDur / 3600).toFixed(1) + 'h';
  $('#sFeels').textContent = T(m.feels);
  $('#sGust').textContent = m.gust == null ? '--' : Math.round(m.gust) + 'km/h';
  $('#sUv').textContent = m.uv == null ? '--' : Math.round(m.uv);
  $('#updTime').textContent = clockTxt(m.updated) + ' 更新';

  renderHourly();
  renderLife();
  renderDaily();
  renderAlert();
  renderDays15();
}

/* ---- 逐小时图 ---- */
function renderHourly() {
  const m = model;
  const svg = $('#hourChart');
  const wrap = $('#chartWrap');
  const W = wrap.clientWidth || 600;
  const Hh = wrap.clientHeight || 200;
  if (!m.hourly || !m.hourly.length) { svg.innerHTML = ''; return; }
  const data = m.hourly.slice(0, hourSpan);
  const n = data.length;

  const padL = 26, padR = 26;
  const top = 50, bottom = 42;
  const chartTop = top, chartBottom = Hh - bottom;
  const temps = data.map((d) => (d.temp == null ? 0 : d.temp));
  const tMin = Math.min(...temps), tMax = Math.max(...temps);
  const span = Math.max(3, tMax - tMin);
  const y = (v) => chartBottom - ((v - tMin) / span) * (chartBottom - chartTop);
  const x = (i) => padL + (i / (n - 1)) * (W - padL - padR);

  const pts = data.map((d, i) => [x(i), y(d.temp == null ? 0 : d.temp)]);

  // 平滑曲线
  let path = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const area = path + ` L ${pts[pts.length - 1][0]} ${chartBottom} L ${pts[0][0]} ${chartBottom} Z`;

  let s = `<defs>
    <linearGradient id="tGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="var(--accent)" stop-opacity=".42"/>
      <stop offset="1" stop-color="var(--accent)" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="lGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#dff0ff" stop-opacity=".95"/>
      <stop offset="1" stop-color="#dff0ff" stop-opacity=".55"/>
    </linearGradient>
  </defs>`;
  s += `<path d="${area}" fill="url(#tGrad)"/>`;

  // 降水概率柱
  const barW = Math.max(2, Math.min(7, (W / n) * .38));
  data.forEach((d, i) => {
    const pop = clamp(d.pop || 0, 0, 100);
    if (!pop) return;
    const h = (pop / 100) * 26;
    s += `<rect x="${(x(i) - barW / 2).toFixed(1)}" y="${(chartBottom - h).toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="${(barW / 2).toFixed(1)}" fill="#8fd0ff" opacity="${(0.18 + pop / 160).toFixed(2)}"/>`;
  });

  s += `<path d="${path}" fill="none" stroke="url(#lGrad)" stroke-width="2.2" stroke-linecap="round"/>`;

  // 点 + 温度标注（每 2 个点一个，避免拥挤）
  const step = n > 24 ? 4 : 2;
  data.forEach((d, i) => {
    const isHourStep = i % step === 0 || i === n - 1;
    if (isHourStep) {
      s += `<circle cx="${x(i).toFixed(1)}" cy="${y(d.temp).toFixed(1)}" r="2.4" fill="#fff" opacity=".9"/>`;
      const ly = Math.max(36, y(d.temp) - 10);
      s += `<text x="${x(i).toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="10.5" fill="rgba(255,255,255,.88)" font-family="var(--num)">${TN(d.temp)}°</text>`;
    }
    // 图标 + 时间
    if (i % (n > 24 ? 4 : 3) === 0 || i === n - 1) {
      const ic = icon(kindOf(d.code), d.isDay, 19);
      const ix = clamp(x(i) - 9.5, 2, W - 21);
      const tstamp = new Date(d.time);
      s += `<g transform="translate(${ix.toFixed(1)},5)" opacity=".94">${ic}</g>`;
      s += `<text x="${x(i).toFixed(1)}" y="${Hh - 12}" text-anchor="middle" font-size="10" fill="rgba(255,255,255,.5)" font-family="var(--ui)">${i === 0 ? '现在' : hourTxt(tstamp)}</text>`;
    }
  });

  // 白昼分隔（日出日落位置）
  s += `<line x1="${padL}" y1="${chartBottom}" x2="${W - padR}" y2="${chartBottom}" stroke="rgba(255,255,255,.10)" stroke-width="1"/>`;
  s += `<line x1="${x(0)}" y1="${chartTop - 12}" x2="${x(0)}" y2="${chartBottom}" stroke="rgba(255,255,255,.22)" stroke-width="1" stroke-dasharray="2 3"/>`;

  svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`);
  svg.setAttribute('width', W);
  svg.setAttribute('height', Hh);
  svg.innerHTML = s;

  // 悬浮提示
  svg.onmousemove = (e) => {
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let idx = Math.round(((px - padL) / (W - padL - padR)) * (n - 1));
    idx = clamp(idx, 0, n - 1);
    const d = data[idx];
    const tip = $('#chartTip');
    const tt = new Date(d.time);
    tip.hidden = false;
    tip.innerHTML = `<b>${TN(d.temp)}°</b> · ${KIND_CN[kindOf(d.code)]}<br>${pad(tt.getMonth() + 1)}/${pad(tt.getDate())} ${hourTxt(tt)} · 降水 ${Math.round(d.pop || 0)}%`;
    const left = (x(idx) / W) * rect.width;
    tip.style.left = Math.min(rect.width - 70, Math.max(70, left)) + 'px';
    tip.style.top = Math.max(46, (y(d.temp) / Hh) * rect.height - 8) + 'px';
  };
  svg.onmouseleave = () => { $('#chartTip').hidden = true; };
}

/* ---- 生活指数 ---- */
function renderLife() {
  const m = model;
  const t = m.temp;
  const next12 = (m.hourly || []).slice(0, 12);
  const rain12 = next12.reduce((a, d) => a + (d.precip || 0), 0);
  const maxPop = Math.max(0, ...next12.map((d) => d.pop || 0));
  const wear = t >= 28 ? '短袖短裤' : t >= 22 ? '单层长袖' : t >= 15 ? '薄外套' : t >= 8 ? '夹克毛衣' : t >= 0 ? '厚外套' : '羽绒服';
  const car = rain12 > .3 || maxPop > 60 ? '不宜洗车' : '适宜洗车';
  const sport = (m.air && m.air.aqi > 150) || rain12 > 2 ? '不宜户外' : t > 33 || t < 0 ? '适度运动' : '适宜运动';
  const dry = (m.humidity || 60) < 45 && (m.uv || 0) > 3 ? '适合晾晒' : rain12 > .2 ? '不宜晾晒' : '一般';
  const items = [
    ['👕', '穿衣', wear],
    ['☀️', '紫外线', uvLevel(m.uv)],
    ['🚗', '洗车', car],
    ['🏃', '运动', sport],
    ['🧺', '晾晒', dry],
  ];
  $('#lifeStrip').innerHTML = items.map(([ic, name, val]) =>
    `<div class="life"><span class="lic">${ic}</span><span class="ltxt"><span class="lname">${name}</span><span class="lval">${val}</span></span></div>`).join('');
}

/* ---- 未来 7 天 ---- */
function rangeOf(daily) {
  const his = daily.map((d) => d.hi).filter((v) => v != null);
  const los = daily.map((d) => d.lo).filter((v) => v != null);
  return [Math.min(...los), Math.max(...his)];
}
function renderDaily() {
  const m = model;
  const list = (m.daily || []).slice(0, 7);
  const [lo, hi] = rangeOf(list);
  const wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  $('#days').innerHTML = list.map((d, i) => {
    const dt = new Date(d.date + 'T00:00');
    const kind = kindOf(d.code);
    const left = ((d.lo - lo) / Math.max(1, hi - lo)) * 100;
    const wide = ((d.hi - d.lo) / Math.max(1, hi - lo)) * 100;
    const label = i === 0 ? '今天' : i === 1 ? '明天' : wk[dt.getDay()];
    return `<div class="day${i === 0 ? ' today' : ''}">
      <div class="d-top"><b>${label}</b><span>${pad(dt.getMonth() + 1)}/${pad(dt.getDate())}</span></div>
      <div class="d-mid">
        <span class="d-icon">${icon(kind, true, 26)}</span>
        <span class="d-temp">${TN(d.hi)}°<span>${TN(d.lo)}°</span></span>
      </div>
      <div class="d-bar"><i style="left:${left.toFixed(1)}%;width:${Math.max(6, wide).toFixed(1)}%"></i></div>
      <div class="d-pop">${d.pop ? `<svg viewBox="0 0 24 24" fill="none" stroke-width="2"><path d="M12 3.5S6 10 6 14a6 6 0 0 0 12 0c0-4-6-10.5-6-10.5Z"/></svg>${Math.round(d.pop)}%` : ''}</div>
    </div>`;
  }).join('');
}

/* ---- 15 天 ---- */
function renderDays15() {
  const m = model;
  if (!m || !m.daily) return;
  const list = m.daily.slice(0, 15);
  const [lo, hi] = rangeOf(list);
  const wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  $('#d15').innerHTML = list.map((d, i) => {
    const dt = new Date(d.date + 'T00:00');
    const left = ((d.lo - lo) / Math.max(1, hi - lo)) * 100;
    const wide = ((d.hi - d.lo) / Math.max(1, hi - lo)) * 100;
    return `<div class="d15-row">
      <div><div class="dt">${i === 0 ? '今天' : wk[dt.getDay()]}</div><div class="dtt">${pad(dt.getMonth() + 1)}/${pad(dt.getDate())}</div></div>
      <div class="d15icon">${icon(kindOf(d.code), true, 20)}</div>
      <div class="cond">${KIND_CN[kindOf(d.code)]}${d.pop ? ` <span style="color:#8fd0ff;font-size:10.5px">${Math.round(d.pop)}%</span>` : ''}</div>
      <div class="d15-bar"><i style="left:${left.toFixed(1)}%;width:${Math.max(5, wide).toFixed(1)}%"></i></div>
      <div class="dtemp">${TN(d.hi)}° / ${TN(d.lo)}°</div>
    </div>`;
  }).join('');
}

/* ---- 预警（本地研判） ---- */
function renderAlert() {
  const m = model;
  const msgs = [];
  const next6 = (m.hourly || []).slice(0, 6);
  const p6 = next6.reduce((a, d) => a + (d.precip || 0), 0);
  if (m.gust != null && m.gust >= 50) msgs.push(`阵风可达 ${Math.round(m.gust)} km/h，注意高空坠物与门窗`);
  if (m.temp != null && m.temp >= 35) msgs.push(`高温 ${Math.round(m.temp)}°，注意补水防晒`);
  if (m.temp != null && m.temp <= -5) msgs.push(`低温 ${Math.round(m.temp)}°，注意防冻保暖`);
  if (p6 >= 3) msgs.push(`未来 6 小时累计降水约 ${p6.toFixed(1)} mm，出门带伞`);
  if (m.visibility != null && m.visibility < 800) msgs.push('能见度偏低，驾车减速慢行');
  const bar = $('#alertBar');
  if (!msgs.length) { bar.hidden = true; return; }
  bar.hidden = false;
  $('#alertTxt').textContent = msgs.join(' · ');
}

/* ---------------- 城市列表 / 抽屉 ---------------- */
function renderCityList() {
  const box = $('#cityList');
  const active = city();
  box.innerHTML = state.cities.map((c, i) => {
    const cache = c._wx;
    return `<div class="city-item${i === state.cityIdx ? ' active' : ''}" data-i="${i}">
      <div class="ci-main">
        <div class="ci-name">${c.name}${i === state.cityIdx ? ' <span style="font-size:9px;color:var(--accent)">当前</span>' : ''}</div>
        <div class="ci-rgn">${c.admin || ''}</div>
      </div>
      <div class="ci-temp">${cache ? T(cache.temp) : '--'}</div>
      ${state.cities.length > 1 ? `<button class="ci-del" data-del="${i}" title="删除"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>` : ''}
    </div>`;
  }).join('');
  $$('.city-item', box).forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-del]')) return;
      const i = Number(el.dataset.i);
      if (i === state.cityIdx) { closeDrawers(); return; }
      state.cityIdx = i;
      LS.set('cityIdx', i);
      closeDrawers();
      refresh(true);
    });
  });
  $$('[data-del]', box).forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const i = Number(btn.dataset.del);
      state.cities.splice(i, 1);
      if (state.cityIdx >= state.cities.length) state.cityIdx = state.cities.length - 1;
      else if (i < state.cityIdx) state.cityIdx--;
      LS.set('cities', state.cities); LS.set('cityIdx', state.cityIdx);
      renderCityList();
      refresh(true);
    });
  });
}

let searchTimer = 0;
async function doSearch(q) {
  const box = $('#searchResults');
  if (!q || q.length < 1) { box.hidden = true; box.innerHTML = ''; return; }
  try {
    const j = await httpJSON('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=6&language=zh&format=json');
    const list = (j && j.results) || [];
    if (!list.length) { box.hidden = false; box.innerHTML = `<div class="sr-item"><span>没有找到这个城市</span></div>`; return; }
    box.hidden = false;
    box.innerHTML = list.map((r, i) => `<div class="sr-item" data-sr="${i}">
      <span>${r.name}</span><span class="rgn">${[r.admin1, r.country].filter(Boolean).join(' · ')}</span>
    </div>`).join('');
    $$('[data-sr]', box).forEach((el) => el.addEventListener('click', () => {
      const r = list[Number(el.dataset.sr)];
      const builtin = BUILTIN.find((b) => b.name === r.name);
      const item = builtin || { name: r.name, admin: [r.admin1, r.country].filter(Boolean).join(' '), lat: r.latitude, lon: r.longitude, code: null };
      if (!state.cities.some((c) => c.name === item.name && Math.abs(c.lat - item.lat) < .01)) state.cities.push(item);
      state.cityIdx = state.cities.findIndex((c) => c.name === item.name && Math.abs(c.lat - item.lat) < .01);
      LS.set('cities', state.cities); LS.set('cityIdx', state.cityIdx);
      box.hidden = true; $('#citySearch').value = '';
      renderCityList();
      closeDrawers();
      refresh(true);
    }));
  } catch (e) {
    box.hidden = false;
    box.innerHTML = `<div class="sr-item"><span>搜索失败：${e.message}</span></div>`;
  }
}

/* ---------------- 面板控制 ---------------- */
function openPanel(id) {
  closeDrawers();
  $('#scrim').hidden = false;
  const el = $(id);
  el.hidden = false;
  if (id === '#cityDrawer') { renderCityList(); setTimeout(() => $('#citySearch').focus(), 30); }
  if (id === '#setSheet') syncSetUI();
}
function closeDrawers() {
  ['#cityDrawer', '#sourceSheet', '#setSheet', '#sheet15'].forEach((s) => { const el = $(s); if (el) el.hidden = true; });
  $('#scrim').hidden = true;
}
function syncSetUI() {
  $$('#unitSeg button').forEach((b) => b.classList.toggle('on', b.dataset.unit === state.unit));
  $$('#clockSeg button').forEach((b) => b.classList.toggle('on', b.dataset.clock === state.clock));
  $$('#fxSeg button').forEach((b) => b.classList.toggle('on', b.dataset.fx === state.fx));
  $$('#autoSeg button').forEach((b) => b.classList.toggle('on', Number(b.dataset.auto) === Number(state.auto)));
}
function renderSourceList() {
  $('#srcList').innerHTML = SOURCES.map((s) => `<div class="src-item${s.id === state.src ? ' on' : ''}" data-src="${s.id}">
    <span class="src-radio"></span>
    <div class="src-main"><div class="src-name">${s.name}</div><div class="src-desc">${s.desc}</div></div>
    <span class="src-badge">${s.badge}</span>
  </div>`).join('');
  $$('#srcList .src-item').forEach((el) => el.addEventListener('click', () => {
    state.src = el.dataset.src;
    LS.set('src', state.src);
    renderSourceList();
    closeDrawers();
    refresh(true);
  }));
}

/* ---------------- 数据加载 ---------------- */
let refreshing = false;
async function refresh(showToast) {
  if (refreshing) return;
  refreshing = true;
  const c = city();
  try {
    const m = await loadWeather();
    model = m;
    const cur = state.cities[state.cityIdx];
    cur._wx = { temp: m.temp, code: m.code };
    LS.set('cities', state.cities.map(({ _wx, ...r }) => r));
    renderAll();
    if (showToast && m.loadedFrom !== state.src) {
      const name = (SOURCES.find((s) => s.id === m.loadedFrom) || {}).name;
      toast(`主源暂不可用，已自动切换到 ${name}`);
    }
  } catch (e) {
    $('#condTxt').textContent = '获取失败';
    $('#metaLine').textContent = e.message || '网络异常';
    toast('取数失败：' + (e.message || '网络异常'));
  } finally {
    refreshing = false;
  }
}

let toastTimer = 0;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

/* ---------------- 演示数据（设计稿 / 自检用） ---------------- */
function demoModel(scene) {
  const base = new Date();
  base.setMinutes(0, 0, 0);
  const scenes = {
    'clear-day': { code: 1, temp: 24, hi: 28, lo: 15, hour: 14, cloud: 12, hum: 46, wind: 9, deg: 150 },
    'rain-night': { code: 63, temp: 16, hi: 18, lo: 12, hour: 21, cloud: 92, hum: 93, wind: 18, deg: 320 },
    'snow-day': { code: 73, temp: -3, hi: 0, lo: -8, hour: 10, cloud: 88, hum: 82, wind: 12, deg: 40 },
    'thunder': { code: 95, temp: 26, hi: 30, lo: 22, hour: 17, cloud: 96, hum: 88, wind: 26, deg: 200 },
  };
  const s = scenes[scene] || scenes['clear-day'];
  const hourly = [];
  for (let i = 0; i < 72; i++) {
    const tt = new Date(base.getTime() + i * 3600e3);
    const h = tt.getHours();
    const wave = Math.sin(((h - 5) / 24) * Math.PI * 2 - Math.PI / 2);
    const temp = (s.hi + s.lo) / 2 + ((s.hi - s.lo) / 2) * wave;
    const rainy = /rain|thunder/.test(scene);
    const code = rainy ? (h % 7 === 0 ? 80 : s.code) : scene === 'snow-day' ? (h % 9 === 0 ? 71 : s.code) : (h >= 7 && h < 17 ? 1 : 2);
    hourly.push({
      time: localISO(tt), temp: Math.round(temp * 10) / 10, code,
      pop: rainy ? (20 + ((h * 13) % 70)) : (scene === 'snow-day' ? 30 : 0),
      precip: rainy ? Math.random() * 1.4 : 0, isDay: h >= 7 && h < 18, vis: 12000, dew: s.temp - 6,
    });
  }
  const daily = [];
  const wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  for (let i = 0; i < 15; i++) {
    const d = new Date(base.getTime() + i * 864e5);
    const drift = Math.sin(i * .7) * 3;
    daily.push({
      date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
      code: i === 0 ? s.code : [1, 2, 3, 61, 2, 1, 80][i % 7],
      hi: Math.round(s.hi + drift), lo: Math.round(s.lo + drift - 1),
      pop: [0, 10, 35, 60, 20, 0, 45][i % 7],
      precipSum: [0, 0, 1.2, 6.4, .6, 0, 3.1][i % 7],
      uv: [4.2, 3.1, 2.4, 1.1, 3.8, 5.2, 2.2][i % 7],
      sunrise: daily_iso(d, 6, 52), sunset: daily_iso(d, 18, 6),
      windMax: 14 + i, gustMax: 22 + i * 1.4, sunDur: 22000 - i * 900,
    });
  }
  return {
    src: 'open-meteo', loadedFrom: 'open-meteo', updated: new Date(),
    temp: s.temp, feels: s.temp + 1.5, code: s.code, isDay: s.hour >= 7 && s.hour < 18,
    hi: s.hi, lo: s.lo, humidity: s.hum, pressure: 1012, windSpeed: s.wind, windDeg: s.deg,
    gust: s.wind * 1.6, precip: /rain|thunder/.test(scene) ? 0.8 : 0, cloud: s.cloud,
    visibility: 11000, dew: s.temp - 7, uv: 4.2,
    sunrise: daily_iso(base, 6, 52), sunset: daily_iso(base, 18, 6), sunDur: 26800,
    hourly, daily,
    air: { aqi: /rain|thunder/.test(scene) ? 28 : /snow/.test(scene) ? 62 : 42, pm25: 18.4, pm10: 32.1, primary: 'PM2.5' },
    _demoHour: s.hour, _hour: s.hour,
  };
}
function daily_iso(d, h, m) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
  return localISO(t);
}

/* ---------------- 启动 ---------------- */
function initWindowChrome() {
  const wv = window.chrome && window.chrome.webview;
  const post = (m) => { try { wv && wv.postMessage(m); } catch {} };
  $$('[data-win]').forEach((b) => b.addEventListener('click', () => post(b.dataset.win)));
  const bar = $('#topbar');
  bar.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button')) return;
    post('drag');
  });
  bar.addEventListener('dblclick', (e) => {
    if (e.target.closest('button')) return;
    post('max');
  });
}

function initEvents() {
  $('#cityBtn').addEventListener('click', () => openPanel('#cityDrawer'));
  $('#srcBtn').addEventListener('click', () => { renderSourceList(); openPanel('#sourceSheet'); });
  $('#setBtn').addEventListener('click', () => openPanel('#setSheet'));
  $('#reloadBtn').addEventListener('click', () => refresh(true));
  $('#open15').addEventListener('click', () => { renderDays15(); openPanel('#sheet15'); });
  $('#scrim').addEventListener('click', closeDrawers);
  $$('[data-close]').forEach((b) => b.addEventListener('click', closeDrawers));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawers(); });

  $('#citySearch').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    const q = e.target.value.trim();
    searchTimer = setTimeout(() => doSearch(q), 320);
  });

  $$('#hourSeg button').forEach((b) => b.addEventListener('click', () => {
    hourSpan = Number(b.dataset.hours);
    $$('#hourSeg button').forEach((x) => x.classList.toggle('on', x === b));
    renderHourly();
  }));

  $$('#unitSeg button').forEach((b) => b.addEventListener('click', () => {
    state.unit = b.dataset.unit; LS.set('unit', state.unit); syncSetUI(); renderAll();
  }));
  $$('#clockSeg button').forEach((b) => b.addEventListener('click', () => {
    state.clock = b.dataset.clock; LS.set('clock', state.clock); syncSetUI(); renderAll();
  }));
  $$('#fxSeg button').forEach((b) => b.addEventListener('click', () => {
    state.fx = b.dataset.fx; LS.set('fx', state.fx); stage.setLevel(state.fx); syncSetUI();
  }));
  $$('#autoSeg button').forEach((b) => b.addEventListener('click', () => {
    state.auto = Number(b.dataset.auto); LS.set('auto', state.auto); syncSetUI(); scheduleAuto();
  }));
  $('#accentBtn').addEventListener('click', openAccentPicker);
  $('#accentReset').addEventListener('click', () => {
    state.customAccent = '';
    LS.set('customAccent', '');
    applyAccent();
  });

  window.addEventListener('resize', () => { renderHourly(); });
}

let autoTimer = 0;
function scheduleAuto() {
  clearInterval(autoTimer);
  if (state.auto > 0) autoTimer = setInterval(() => refresh(false), state.auto * 60000);
}

function buildCompass() {
  const g = $('#compassTicks');
  let s = '';
  for (let i = 0; i < 36; i++) {
    const a = (i * 10) * Math.PI / 180;
    const r1 = 52, r2 = i % 9 === 0 ? 44 : 48;
    const x1 = 60 + Math.sin(a) * r1, y1 = 60 - Math.cos(a) * r1;
    const x2 = 60 + Math.sin(a) * r2, y2 = 60 - Math.cos(a) * r2;
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  }
  const dirs = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
  dirs.forEach(([lbl, deg]) => {
    const a = deg * Math.PI / 180;
    const x = 60 + Math.sin(a) * 34, y = 60 - Math.cos(a) * 34 + 3;
    s += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${lbl}</text>`;
  });
  g.innerHTML = s;
}

function showDbg() {
  setTimeout(() => {
    const d = document.createElement('pre');
    const day = document.querySelector('.day');
    const rail = document.querySelector('.rail');
    const hero = document.querySelector('.hero');
    d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9998;background:#001a33;color:#9fe;font:11px/1.4 Consolas;padding:6px;border-radius:6px';
    d.textContent = [
      'win ' + innerWidth + 'x' + innerHeight + ' dpr' + devicePixelRatio,
      'doc ' + document.documentElement.scrollWidth + 'x' + document.documentElement.scrollHeight,
      'daily top ' + $('#dailyBar').getBoundingClientRect().top.toFixed(0) + ' h ' + $('#dailyBar').getBoundingClientRect().height.toFixed(0),
      'daysW ' + $('.days').getBoundingClientRect().width.toFixed(0),
      'dayW ' + (day ? day.getBoundingClientRect().width.toFixed(0) + ' h' + day.getBoundingClientRect().height.toFixed(0) : '-'),
      'rail ' + rail.getBoundingClientRect().top.toFixed(0) + '..' + rail.getBoundingClientRect().bottom.toFixed(0),
      'hero ' + hero.getBoundingClientRect().top.toFixed(0) + '..' + hero.getBoundingClientRect().bottom.toFixed(0),
      'metricsW ' + $('.metrics').getBoundingClientRect().width.toFixed(0) + ' n=' + $$('.metrics .metric').length,
      'mq1180 ' + (matchMedia('(max-width:1180px)').matches ? 'on' : 'off'),
    ].join('\n');
    document.body.appendChild(d);
  }, 500);
}

async function boot() {
  stage = createStage($('#sky'), $('#fx'));
  stage.setLevel(state.fx);
  buildCompass();
  initWindowChrome();
  initEvents();
  applyAccent();
  syncSetUI();
  scheduleAuto();

  const params = new URLSearchParams(location.search);
  const demo = params.get('demo');
  if (demo) {
    const scene = params.get('scene') || 'clear-day';
    state.cities = [ { name: '大余县', admin: '江西省赣州市', lat: 25.3967, lon: 114.3575, code: '101240705' }, { name: '上海市', admin: '上海市', lat: 31.2304, lon: 121.4737, code: '101020100' }, { name: '广州市', admin: '广东省', lat: 23.1291, lon: 113.2644, code: '101280101' } ];
    model = demoModel(scene);
    state.cities[0]._wx = { temp: model.temp };
    state.cities[1]._wx = { temp: 27 };
    state.cities[2]._wx = { temp: 31 };
    state.cityIdx = 0;
    renderAll();
    if (params.get('panel') === 'city') openPanel('#cityDrawer');
    if (params.get('panel') === 'source') { renderSourceList(); openPanel('#sourceSheet'); }
    if (params.get('panel') === 'set') openPanel('#setSheet');
    if (params.get('panel') === '15') { renderDays15(); openPanel('#sheet15'); }
    $$('.now,.hourly-card,.life-strip,.rail .card,.day').forEach((el, i) => {
      el.classList.add('reveal');
      el.style.animationDelay = (i * 28) + 'ms';
    });
    if (params.get('debug') || params.get('panel') === 'dbg') showDbg();
    return;
  }

  await refresh(false);
  const qs = new URLSearchParams(location.search);
  if (qs.get('panel') === 'dbg') showDbg();
  if (qs.get('panel') === 'city') openPanel('#cityDrawer');
  if (qs.get('panel') === 'source') { renderSourceList(); openPanel('#sourceSheet'); }
  if (qs.get('panel') === 'set') openPanel('#setSheet');
  if (qs.get('panel') === '15') { renderDays15(); openPanel('#sheet15'); }
  $$('.now,.hourly-card,.life-strip,.rail .card,.day').forEach((el, i) => {
    el.classList.add('reveal');
    el.style.animationDelay = (i * 28) + 'ms';
  });
}

boot().catch((e) => __fail('BOOT ' + ((e && e.stack) || e)));
