// The plan is kept in this browser's localStorage so a reload does not lose it. Nothing is sent anywhere.
import { NAMES } from "./engine.js";
const KEY = "spend-it-right.plan";

const num = x => Number.isFinite(x) && x >= 0, optional = x => x === null || num(x);
const strings = x => Array.isArray(x) && x.every(s => typeof s === "string");
const topics = xs => xs.every(k => Object.hasOwn(NAMES, k));
// Stored text can be damaged or edited, so nothing is planned from it unchecked.
const sound = b => !!b && typeof b.goal === "string" && num(b.budget) && b.budget <= 1e9
  && !!b.topics && typeof b.topics === "object" && topics(Object.keys(b.topics)) && Object.values(b.topics).every(num)
  && ["avoid", "languages", "without", "must", "cannot"].every(k => strings(b[k])) && topics(b.avoid)
  && ["maxPerView", "maxShare"].every(k => num(b[k])) && Number.isInteger(b.maxCreators) && b.maxCreators >= 0 && b.maxCreators <= 100
  && ["maxPay", "maxFollowers", "minFollowers"].every(k => optional(b[k]));

// `store` is localStorage, or null where the browser refuses it.
export function forget(store) { try { store.removeItem(KEY); } catch { /* nothing to clear */ } }
export function save(store, state) {
  try { store.setItem(KEY, JSON.stringify({ v: 1, ...state })); return true; }
  catch { forget(store); return false; }       // an older plan must not come back in place of this one
}
export function load(store) {
  try {
    const s = JSON.parse(store.getItem(KEY));
    return s?.v === 1 && sound(s.brief) && Array.isArray(s.history) && s.history.every(sound) ? s : null;
  } catch { return null; }
}
