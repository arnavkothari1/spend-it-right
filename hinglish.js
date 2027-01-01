// Hinglish (Hindi in English letters) put into the plain English that the rules already read.
const MARK = /\b(karo|kar ?do|kar ?dijiye|kar ?ke|karke|karna|karein|kijiye|hata|hatao|hatado|nikal|nikalo|kyun?|kyo|kyon|kitn[aei]|chahiye|chahte|nahin?|hain?|kya|kaun|kaunse|kaise|khelo|badha|badhao|ghata|ghatao|dikhao|batao|bata|paisa|paise|rakho|rakhna|sirf|zyada|jyada|dalo|daal|daalo|theek|thik|mehe?nga|mehe?nge|sasta|saste|chh?ote|bade|bada|wapas|kharcha|bharosa|asli|nakli|wale?|wali|lekar|liye|humein|hume|hamare|hamara|humara|accha|acha|bahut|thoda|jagah|badle|aur bhi)\b/g;
export const isHinglish = t => new Set(t.toLowerCase().match(MARK) || []).size > 0;

const WORDS = [[/\bladki(yon|yaan|yan|ya)?\b|\bmahila(on|yen)?\b|\bauraton\b/g, "women"], [/\bladk(e|on)\b/g, "boys"], [/\bbacch?(on|e|a)\b/g, "kids"], [/\bkapd(e|on|a)\b/g, "clothes"],
  [/\bjoot(e|on|a)\b/g, "shoes"], [/\bsabun\b/g, "soap"], [/\bdoodh\b/g, "milk"], [/\bkhan[ae]\b/g, "food"], [/\bpadhai\b/g, "study"], [/\bkitab(en|on|ein)?\b/g, "books"], [/\bgaadi(yan|yon)?\b/g, "cars"],
  [/\bghar\b/g, "home"], [/\btel\b/g, "cooking oil"], [/\bgehne\b/g, "jewellery"], [/\bkhel\b/g, "sports"], [/\bsafar\b/g, "travel"], [/\bdawai(yan)?\b/g, "medicine"], [/\bgaan[ae]\b/g, "songs"], [/\bfilmein\b/g, "film"], [/\bsehat\b/g, "health"]];
export const englishWords = text => WORDS.reduce((t, [rx, w]) => t.replace(rx, w), text.toLowerCase());

const NO = /\b(mat|nahin?|hata\w*|nikal\w*|band|bina|drop|remove)\b/, WHY = /\b(kyun?|kyon?)\b/;
const has = (t, rx) => rx.test(t);
// "Mat hatao" is the opposite of "hatao".
const KEEP = /\b(mat|nahin?) (hata\w*|nikal\w*)|\b(hata\w*|nikal\w*) (mat|nahin?)\b/;

// `find` gives the creators, topics, languages and money named in a clause.
export function english(text, budget, find) {
  const t = englishWords(text).replace(/\blaakh\b/g, "lakh"), { ids, topics, langs, amount, rupees } = find(t);
  const who = ids.map(i => `creator ${i}`).join(" and "), no = has(t, NO);
  if (/\b(wapas|pehle jaisa|undo)\b/.test(t)) return "undo";
  if (/\b(agar|if)\b/.test(t) && amount) return `what if the budget is ${rupees}`;
  if (ids.length) {
    if (/\b(ki jagah|ke badle|instead)\b/.test(t) && ids.length === 2) return `replace creator ${ids[0]} with creator ${ids[1]}`;
    if (has(t, WHY)) return no && !/\b(hata|nikal)/.test(t) ? `why not ${who}` : `why ${who}${/mehe?ng|paisa|paise|zyada/.test(t) ? " so expensive" : ""}`;
    if (/\b(flop|fail)\b/.test(t)) return `what if ${who} flops`;
    if (has(t, KEEP)) return `don't drop ${who}`;
    if (no) return `drop ${who}`;
    if (/kitn[aei]|kya\b/.test(t)) return `tell me about ${who}`;
    if (/\b(zyada|jyada|aur|badha\w*)\b.*\b(paisa|paise|post|video|budget)|\b(paisa|paise|budget)\b.*\b(zyada|jyada|badha\w*)/.test(t)) return `spend more on ${who}`;
    if (/\b(rakh\w*|da+l\w*|jod\w*|add|lo|le lo|chahiye|include|shamil)\b/.test(t)) return `keep ${who}`;
    return `why ${who}`;
  }
  if (has(t, KEEP) && (langs.length || topics.length)) return `don't remove ${[...langs, ...topics].join(" and ")}`;
  if (amount && /\bse (zyada|jyada|upar)\b.*\b(mat|nahin?)\b/.test(t)) return `no more than ${rupees}`;
  if (amount && /\bmat\b/.test(t)) return `don't change the budget to ${rupees}`;
  if (/\b(ghata\w*|badha\w*|kam) (mat|nahin?)\b|\bmat (ghata|badha)/.test(t)) return "don't change the budget";
  if (/\bsafe\b.*\bmat\b/.test(t)) return "don't play it safer";
  if (amount) {
    const views = /\bviews?\b/.test(t);
    if (views) return `can we get ${rupees} views`;
    const up = /badha|zyada|jyada|increase|raise|\badd\b|\baur\b/.test(t), down = /\bkam\b|ghata|cut|reduce/.test(t), to = /\btak\b|\bkar ?ke\b|\bmein\b|\bme\b/.test(t);
    if (has(t, WHY) || /mehe?ng/.test(t)) return "too expensive";
    if (/\b(kya|kitn[aei])\b/.test(t)) return `what if the budget is ${rupees}`;
    if (up && !to && amount < budget) return `increase the budget by ${rupees}`;
    if (down && !to && /\bse kam\b|\bby\b/.test(t) && amount < budget / 2) return `cut the budget by ${rupees}`;
    return `make the budget ${rupees}`;
  }
  const pct = t.match(/(\d+) ?(%|percent)/);
  if (pct && /budget|paisa|paise|kharcha/.test(t)) return `${/badha|zyada|jyada|increase/.test(t) ? "increase" : "cut"} the budget by ${pct[1]}%`;
  if (/mehe?ng|zyada paisa|bahut zyada/.test(t)) return "too expensive";
  if (/\b(asli|nakli|fake|farzi)\b/.test(t)) return "are they fake";
  if (/\brisk\b/.test(t) && /\b(kam|safe|nahin?)\b/.test(t) || /\bsafe\b.*\b(khel\w*|rakh\w*|kar\w*|plan)\b/.test(t) && !/\bkya\b/.test(t)) return "play it safer";
  if (/risk/.test(t) && /\b(sabse|kaun|kis)/.test(t)) return "who is the riskiest";
  if (/bharosa|\bpakk[aei]\b|\bsure\b|\brisk\b|guarantee/.test(t)) return "how sure are you";
  if (langs.length) return no ? `no ${langs.join(" and ")}` : /\bkitn[aei]|\bkya\b|\bkaun/.test(t) ? text : /\b(bhi|add|aur)\b/.test(t) ? `also ${langs.join(" and ")}` : `only ${langs.join(" and ")}`;
  if (/\bchh?ot[ei]\b|\bsmall/.test(t)) return no ? "no small creators" : "smaller creators only";
  if (/\bbad[ei]\b|\bfamous\b|\bmashhoor\b/.test(t)) return no ? "smaller creators only" : has(t, WHY) || /\bkya\b/.test(t) ? "compare with the most followed" : "bigger creators";
  if (topics.length && /kitn[aei]|trend|chal rah[aei]/.test(t)) return `is ${topics[0]} trending`;
  if (topics.length) return has(t, WHY) ? `why ${topics[0]}` : no ? `no ${topics.join(" and ")}` : /\bkam\b/.test(t) ? `less ${topics[0]}` : /\bsirf\b/.test(t) ? `only ${topics.join(" and ")}` : /\bkya\b/.test(t) && !/\bsakt/.test(t) ? text : `more ${topics.join(" and ")}`;
  if (/creators?|log\b|influencers?/.test(t) && /\bkam\b/.test(t)) return "fewer creators";
  if (/creators?|influencers?/.test(t) && /\b(badha\w*|zyada|jyada)\b/.test(t)) return "more creators";
  const n = t.match(/\b(\d{1,2}|ek|do|teen|char|paanch)\b (?:hi )?(creators?|log|influencers?)/);
  if (n && !/\bkya\b|kyun?/.test(t)) return `only ${{ ek: 1, do: 2, teen: 3, char: 4, paanch: 5 }[n[1]] || n[1]} creators`;
  if (/\b(kaun|aur|koi)\b.*\b(creators?|options?|naam)\b/.test(t) && /\b(aur|doosr[aei]|dusr[aei]|alag)\b/.test(t)) return "who else";
  if (/\bviews?\b/.test(t)) return /\b(badha\w*|zyada|jyada)\b/.test(t) ? text : "how many views in total";
  if (/\b(sales?|bikri|order|download|customers?|fayda|faida|profit)\b/.test(t)) return "what about sales";
  if (/\b(kab|din|kitna time|kitne time)\b/.test(t)) return "how long will it take";
  if (/\bbudget\b|\bkharcha\b|\bpais[ae]\b/.test(t) && /\b(kahan|kaise|kis|kise|kisko|batao|dikhao|breakdown|split|kitn[aei])\b/.test(t)) return "show the budget split";
  if (/\bbudget\b|\bkharcha\b/.test(t) && /\bkam\b|ghata|badha|zyada|jyada/.test(t)) return /badha|zyada|jyada/.test(t) ? "increase the budget" : "cut the budget";
  if (/\b(kaise|kis basis|kyun?|kyon?)\b.*\b(chun\w*|choose|select\w*|decide|liya|liye|pick)\b/.test(t)) return no ? "why not" : "how did you choose";
  if (/\b(boss|summary|short mein|short me)\b/.test(t)) return "summarise this for my boss";
  if (/\b(manzoor|approve|final kar)/.test(t)) return no ? text : "approve";
  if (/^(ha+n,? )?(theek|thik|accha|acha|sahi|badhiya)( hai)?[.! ]*$/.test(t)) return "ok";
  return text;
}
