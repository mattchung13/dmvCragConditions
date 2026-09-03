/* ---------------------------------------------------
   Send It? — DMV Crag Conditions
   APIs: Open-Meteo (weather + precip history)
         USGS Instantaneous Values (Potomac gauge at Little Falls)
--------------------------------------------------- */

const USGS_SITE = "01646500"; // Potomac River at Little Falls Pump Station, near DC
const RIVER_DISCHARGE_DANGER_CFS = 8000; // above this, river-adjacent crags get flagged regardless of rain

const state = {
  map: null,
  markers: {},
  conditions: {}, // cragId -> computed condition object
  riverData: null,
  activeCragId: null
};

/* ---------------------------------------------------
   API calls
--------------------------------------------------- */

async function fetchWeather(crag) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", crag.lat);
  url.searchParams.set("longitude", crag.lon);
  url.searchParams.set("hourly", "precipitation,temperature_2m");
  url.searchParams.set("daily", "temperature_2m_max,temperature_2m_min,precipitation_sum");
  url.searchParams.set("current", "temperature_2m,wind_speed_10m");
  url.searchParams.set("past_days", "3");
  url.searchParams.set("forecast_days", "1");
  url.searchParams.set("temperature_unit", "fahrenheit");
  url.searchParams.set("wind_speed_unit", "mph");
  url.searchParams.set("precipitation_unit", "inch");
  url.searchParams.set("timezone", "auto");

  const res = await fetch(url);
  if (!res.ok) throw new Error("Weather fetch failed for " + crag.name);
  return res.json();
}

async function fetchRiverData() {
  const url = new URL("https://waterservices.usgs.gov/nwis/iv/");
  url.searchParams.set("sites", USGS_SITE);
  url.searchParams.set("parameterCd", "00060,00065"); // discharge, gauge height
  url.searchParams.set("format", "json");
  url.searchParams.set("period", "P1D");

  const res = await fetch(url);
  if (!res.ok) throw new Error("USGS fetch failed");
  const data = await res.json();

  const series = data?.value?.timeSeries || [];
  const discharge = series.find(s => s.variable?.variableCode?.[0]?.value === "00060");
  const gaugeHeight = series.find(s => s.variable?.variableCode?.[0]?.value === "00065");

  const latest = (s) => {
    const vals = s?.values?.[0]?.value;
    if (!vals || !vals.length) return null;
    const last = vals[vals.length - 1];
    return { value: parseFloat(last.value), dateTime: last.dateTime };
  };

  return {
    discharge: latest(discharge),
    gaugeHeight: latest(gaugeHeight)
  };
}

/* ---------------------------------------------------
   Data -> condition logic
--------------------------------------------------- */

function hoursSinceLastRain(weatherJson) {
  const times = weatherJson.hourly.time;
  const precip = weatherJson.hourly.precipitation;

  // walk backward from the most recent hour we have data for
  const now = new Date(weatherJson.current.time);
  let lastRainTime = null;

  for (let i = times.length - 1; i >= 0; i--) {
    const t = new Date(times[i]);
    if (t > now) continue; // skip forecast hours beyond "now"
    if (precip[i] && precip[i] > 0.01) {
      lastRainTime = t;
      break;
    }
  }

  if (!lastRainTime) return { hours: null, label: "No rain in the last 3 days" };

  const diffMs = now - lastRainTime;
  const hours = Math.round(diffMs / (1000 * 60 * 60));
  const label = hours < 1 ? "Raining now / just stopped" : `${hours} hr${hours === 1 ? "" : "s"} ago`;
  return { hours, label };
}

function computeCondition(crag, weatherJson, riverData) {
  const rain = hoursSinceLastRain(weatherJson);
  const current = weatherJson.current;
  const today = weatherJson.daily;

  let status = "green";
  let reason = `Dry for over ${crag.dryHours} hours, rock should be in shape.`;

  if (rain.hours === null) {
    status = "green";
    reason = "No recorded rain in the last 3 days.";
  } else if (rain.hours < crag.dryHours * 0.5) {
    status = "red";
    reason = `Rained ${rain.label.toLowerCase()}. This rock needs roughly ${crag.dryHours} hrs to dry, give it more time.`;
  } else if (rain.hours < crag.dryHours) {
    status = "amber";
    reason = `Rained ${rain.label.toLowerCase()}. Getting close to dry (usually needs ~${crag.dryHours} hrs) but check the base before committing.`;
  } else {
    status = "green";
    reason = `Rained ${rain.label.toLowerCase()}, well past the ~${crag.dryHours} hr dry window.`;
  }

  // river override for gauge-adjacent crags
  let riverNote = null;
  if (crag.riverGauge && riverData?.discharge?.value != null) {
    const cfs = riverData.discharge.value;
    riverNote = `${Math.round(cfs).toLocaleString()} cfs`;
    if (cfs > RIVER_DISCHARGE_DANGER_CFS) {
      status = "red";
      reason = `Potomac is running high (${riverNote}). Approach ledges and lower routes are likely underwater or unsafe regardless of rain.`;
    }
  }

  return {
    status,
    reason,
    rainLabel: rain.label,
    nowTemp: current ? Math.round(current.temperature_2m) : null,
    highTemp: today ? Math.round(today.temperature_2m_max?.[today.temperature_2m_max.length - 1]) : null,
    wind: current ? Math.round(current.wind_speed_10m) : null,
    riverNote
  };
}

/* ---------------------------------------------------
   Map setup
--------------------------------------------------- */

function initMap() {
  state.map = L.map("map", {
    zoomControl: true,
    attributionControl: true
  }).setView([38.95, -77.35], 8.4);

  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19
  }).addTo(state.map);

  CRAGS.forEach(crag => {
    const icon = L.divIcon({
      className: "",
      html: `<div class="crag-pin status-loading" id="pin-${crag.id}"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
    const marker = L.marker([crag.lat, crag.lon], { icon }).addTo(state.map);
    marker.bindPopup(`<b>${crag.name}</b><br>${crag.rock}`);
    marker.on("click", () => selectCrag(crag.id));
    state.markers[crag.id] = marker;
  });
}

const STATUS_LABEL = { green: "Dry and on", amber: "Give it time", red: "Stay home", loading: "Checking" };

function updatePin(cragId, status) {
  const el = document.getElementById(`pin-${cragId}`);
  if (!el) return;
  el.classList.remove("status-loading", "status-green", "status-amber", "status-red");
  el.classList.add(`status-${status}`);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", STATUS_LABEL[status] || "Unknown status");
}

/* ---------------------------------------------------
   Sidebar list
--------------------------------------------------- */

function renderCragList() {
  const list = document.getElementById("cragList");
  list.innerHTML = "";

  CRAGS.forEach(crag => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.className = "crag-item";
    btn.id = `item-${crag.id}`;
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML = `
      <i class="dot dot-green" id="itemdot-${crag.id}" style="background:var(--text-faint)"></i>
      <span class="crag-item-name">${crag.name}</span>
      <span class="crag-item-state">${crag.state}</span>
    `;
    btn.addEventListener("click", () => selectCrag(crag.id));
    li.appendChild(btn);
    list.appendChild(li);
  });
}

function updateListDot(cragId, status) {
  const dot = document.getElementById(`itemdot-${cragId}`);
  if (!dot) return;
  const colorVar = status === "green" ? "var(--green)" : status === "amber" ? "var(--amber)" : status === "red" ? "var(--red)" : "var(--text-faint)";
  dot.style.background = colorVar;
}

/* ---------------------------------------------------
   Detail card
--------------------------------------------------- */

function selectCrag(cragId) {
  state.activeCragId = cragId;
  const crag = CRAGS.find(c => c.id === cragId);
  const cond = state.conditions[cragId];

  document.querySelectorAll(".crag-item").forEach(el => {
    el.classList.toggle("active", el.id === `item-${cragId}`);
    el.setAttribute("aria-pressed", el.id === `item-${cragId}` ? "true" : "false");
  });

  state.map.panTo([crag.lat, crag.lon]);
  state.markers[cragId].openPopup();

  const card = document.getElementById("detailCard");
  card.hidden = false;

  document.getElementById("detailEyebrow").textContent = `${crag.state} · ${crag.rock}`;
  document.getElementById("detailName").textContent = crag.name;
  document.getElementById("detailMeta").textContent = `Approach: ${crag.approach}`;
  document.getElementById("detailNote").textContent = crag.note;

  const riverRow = document.getElementById("riverReadout");
  riverRow.hidden = !crag.riverGauge;

  if (!cond) {
    document.getElementById("statusText").textContent = "Checking conditions…";
    document.getElementById("statusDot").className = "status-dot";
    document.getElementById("dLastRain").textContent = "—";
    document.getElementById("dNowTemp").textContent = "—";
    document.getElementById("dHigh").textContent = "—";
    document.getElementById("dWind").textContent = "—";
    document.getElementById("dRiver").textContent = "—";
    return;
  }

  renderCondition(crag, cond);
}

function renderCondition(crag, cond) {
  if (state.activeCragId !== crag.id) return;

  const statusLabel = { green: "Dry & on", amber: "Give it time", red: "Stay home" }[cond.status];

  const statusDot = document.getElementById("statusDot");
  statusDot.className = `status-dot status-${cond.status}`;
  statusDot.setAttribute("role", "img");
  statusDot.setAttribute("aria-label", statusLabel);
  document.getElementById("statusText").textContent = statusLabel;
  document.getElementById("statusBanner").setAttribute("role", "status");
  document.getElementById("dLastRain").textContent = cond.rainLabel;
  document.getElementById("dNowTemp").textContent = cond.nowTemp != null ? `${cond.nowTemp}°F` : "—";
  document.getElementById("dHigh").textContent = cond.highTemp != null ? `${cond.highTemp}°F` : "—";
  document.getElementById("dWind").textContent = cond.wind != null ? `${cond.wind} mph` : "—";
  document.getElementById("dRiver").textContent = cond.riverNote || "—";
  document.getElementById("detailNote").textContent = cond.reason;
}

/* ---------------------------------------------------
   Region status ticker
--------------------------------------------------- */

function updateTicker() {
  const statuses = Object.values(state.conditions).map(c => c.status);
  if (!statuses.length) return;

  const el = document.getElementById("regionStatus");
  if (statuses.includes("green")) {
    const greenCount = statuses.filter(s => s === "green").length;
    el.textContent = `${greenCount} of ${CRAGS.length} crags climbable right now`;
  } else if (statuses.includes("amber")) {
    el.textContent = "Marginal region-wide, check individual crags";
  } else {
    el.textContent = "Wet across the region, sit tight";
  }
}

function stampLastUpdated() {
  const el = document.getElementById("lastUpdated");
  const now = new Date();
  el.textContent = `Checked ${now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

/* ---------------------------------------------------
   Boot
--------------------------------------------------- */

async function loadAll() {
  const refreshBtn = document.getElementById("refreshBtn");
  refreshBtn.disabled = true;
  refreshBtn.classList.add("spinning");

  try {
    state.riverData = await fetchRiverData();
  } catch (err) {
    console.warn("River data unavailable:", err);
    state.riverData = null;
  }

  await Promise.all(CRAGS.map(async crag => {
    try {
      const weather = await fetchWeather(crag);
      const cond = computeCondition(crag, weather, state.riverData);
      state.conditions[crag.id] = cond;
      updatePin(crag.id, cond.status);
      updateListDot(crag.id, cond.status);
      if (state.activeCragId === crag.id) renderCondition(crag, cond);
    } catch (err) {
      console.error("Failed to load", crag.name, err);
      updatePin(crag.id, "amber");
      updateListDot(crag.id, "amber");
    }
    updateTicker();
  }));

  stampLastUpdated();
  refreshBtn.disabled = false;
  refreshBtn.classList.remove("spinning");
}

document.addEventListener("DOMContentLoaded", () => {
  initMap();
  renderCragList();
  document.getElementById("detailClose").addEventListener("click", () => {
    document.getElementById("detailCard").hidden = true;
    state.activeCragId = null;
    document.querySelectorAll(".crag-item").forEach(el => el.classList.remove("active"));
  });
  document.getElementById("refreshBtn").addEventListener("click", loadAll);
  loadAll();
});
