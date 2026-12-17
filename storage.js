"use strict";

const warning = document.getElementById("storageWarning");
let readFailed = false;
let saved;

function validateState(data, repair = false) {
  function check(condition) {
    if (!condition) throw new Error("Ungültige Backup-Daten");
  }
  const timestamp = n => Number.isInteger(n) && Math.abs(n) <= 253402300799999;
  const nonnegative = n => Number.isFinite(n) && n >= 0;
  function validDay(day) {
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const date = new Date(day);
    return Number.isFinite(+date) && date.toISOString().startsWith(day);
  }

  check(Array.isArray(data?.habits));
  const ids = new Set();
  for (const h of data.habits) {
    check(typeof h?.id === "string" && /^[\w-]+$/.test(h.id) && !ids.has(h.id));
    ids.add(h.id);
    check(typeof h.name === "string" && h.name.trim() && timestamp(h.start));

    // Fehlende Felder älterer Backups ergänzen.
    h.what ??= h.name;
    h.why ??= "";
    h.lastConfirm ??= Date.now();
    h.requireCheckin ??= true;
    h.checkins ??= [];
    h.resets ??= [];
    for (const key of ["best", "daysPerWeek", "timesPerDay", "minutes", "cost"]) {
      h[key] ??= 0;
      if (repair && ["minutes", "cost"].includes(key) && Number.isFinite(h[key]) && h[key] < 0) h[key] = 0;
      check(nonnegative(h[key]));
    }
    check(h.daysPerWeek <= 7 && typeof h.what === "string" && typeof h.why === "string");
    check(timestamp(h.lastConfirm) && typeof h.requireCheckin === "boolean");
    check(Array.isArray(h.checkins) && h.checkins.every(validDay));
    check(Array.isArray(h.resets) && h.resets.every(r =>
      timestamp(r?.at) && nonnegative(r.ms) && timestamp(r.at + r.ms) &&
      (r.note == null || typeof r.note === "string")));
  }
  data.active ??= data.habits[0]?.id ?? null;
  check(ids.has(data.active) || (!ids.size && data.active === null));
  return data;
}

function showWarning(message) {
  warning.textContent = message;
  warning.hidden = false;
}

let baseline;
let saving = false;

function load() {
  const empty = {active:null, habits:[]};
  saved = JSON.stringify(empty);
  readFailed = false;
  baseline = undefined;
  try {
    baseline = localStorage.getItem(KEY);
    if (baseline === null) return empty;
    const data = validateState(JSON.parse(baseline), true);
    saved = JSON.stringify(data);
    return data;
  } catch {
    readFailed = true;
    showWarning("Daten nicht lesbar. Prüfe den Browserspeicher oder stelle unten ein Backup wieder her.");
    return empty;
  }
}

function refreshState() {
  warning.hidden = true;
  state = load();
  ui = {confirm:null, wiz:null};
  render();
}

function syncTabs() {
  if (saving) return;
  try {
    if (localStorage.getItem(KEY) === baseline) return;
  } catch {
    showWarning("Speicher nicht erreichbar. Bitte prüfe die Browser-Einstellungen.");
    return;
  }
  if (ui.confirm || (ui.wiz && (state.habits.length || ui.wiz.step || ui.wiz.what || ui.wiz.q))) {
    showWarning("Änderung in einem anderen Tab. Bitte kopiere deine Eingaben und lade die Seite neu.");
    return;
  }
  refreshState();
}

window.addEventListener("storage", event => {
  if (event.key === KEY || event.key === null) syncTabs();
});
window.addEventListener("focus", syncTabs);

async function save(candidate = state, restore = false) {
  if (saving) return false;
  saving = true;
  function commit() {
    if (localStorage.getItem(KEY) !== baseline) {
      refreshState();
      if (!readFailed) showWarning("Ein anderer Tab hat den Stand geändert. Deine Eingabe wurde nicht gespeichert. Bitte erneut versuchen.");
      return false;
    }
    const raw = JSON.stringify(validateState(candidate));
    if (raw !== baseline) localStorage.setItem(KEY, raw);
    baseline = saved = raw;
    state = candidate;
    readFailed = false;
    warning.hidden = true;
    return true;
  }
  try {
    if (readFailed && !restore) {
      state = JSON.parse(saved);
      return false;
    }
    // Prüfung und Schreiben über alle Tabs hinweg serialisieren.
    return navigator.locks ? await navigator.locks.request(KEY, commit) : commit();
  } catch {
    state = JSON.parse(saved);
    showWarning("Änderung nicht gespeichert. Prüfe die Eingaben, den freien Speicher und die Browser-Einstellungen.");
    return false;
  } finally {
    saving = false;
  }
}
