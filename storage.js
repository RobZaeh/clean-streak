"use strict";

const warning = document.getElementById("storageWarning");
let readFailed = false;
let saved;

function validateState(data) {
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

function load() {
  const empty = {active:null, habits:[]};
  saved = JSON.stringify(empty);
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return empty;
    const data = validateState(JSON.parse(raw));
    saved = JSON.stringify(data);
    return data;
  } catch {
    readFailed = true;
    showWarning("Daten nicht lesbar. Speichern ist zum Schutz deiner Daten gesperrt. Prüfe den Browserspeicher und lade die Seite neu.");
    return empty;
  }
}

function save(candidate = state) {
  try {
    if (readFailed) {
      state = JSON.parse(saved);
      return false;
    }
    const raw = JSON.stringify(candidate);
    localStorage.setItem(KEY, raw);
    saved = raw;
    state = candidate;
    warning.hidden = true;
    return true;
  } catch {
    state = JSON.parse(saved);
    showWarning("Änderung nicht gespeichert. Prüfe den freien Speicher und die Browser-Einstellungen und versuche es erneut.");
    return false;
  }
}
