// Turn plain sentences into a brief, and push-back into changes. Works without a language model.
const PRODUCTS = [
  [/sun ?screen|spf|skin ?care|face ?wash|moisturi|serum|cosmetic|make ?up|lipstick|shampoo|hair oil|beauty|perfume|deodorant|soap/, { beauty: 1, fashion: 0.7, vlogs: 0.4, health: 0.4 }],
  [/cloth|fashion|apparel|kurta|saree|t-?shirt|jeans|shoe|sneaker|footwear|jewel|watch(es)?\b|handbag|backpack/, { fashion: 1, beauty: 0.7, vlogs: 0.5, travel: 0.4 }],
  [/protein|supplement|gym|fitness|yoga|workout|sportswear/, { fitness: 1, health: 0.8, motivation: 0.6, sports: 0.5 }],
  [/snack|chocolate|biscuit|noodle|drink|juice|coffee|tea\b|restaurant|food|masala|spice|ice ?cream|soda|beverage|milk/, { food: 1, vlogs: 0.6, comedy: 0.5, travel: 0.4 }],
  [/course|ed-?tech|exam|tutor|coaching|learning|school|book|stationer|pen\b|notebook/, { study: 1, motivation: 0.7, money: 0.4 }],
  [/coding|programming|developer/, { tech: 1, study: 0.7 }],
  [/cricket|football|bat\b|racket|jersey|sports? (gear|shoe|equipment)/, { sports: 1, fitness: 0.5, vlogs: 0.3 }],
  [/phone|laptop|earbud|headphone|gadget|software|saas|tablet|charger|smart ?watch|camera|speaker/, { tech: 1, gaming: 0.6, study: 0.4 }],
  [/bank|loan|credit card|insurance|invest|mutual fund|fintech|upi|trading|savings/, { money: 1, study: 0.4, motivation: 0.4 }],
  [/video ?game|esport|gaming|console|mobile game/, { gaming: 1, tech: 0.6, comedy: 0.4 }],
  [/hotel|flight|travel|luggage|holiday|resort|tourism/, { travel: 1, vlogs: 0.7, food: 0.4 }],
  [/candle|handmade|craft|plants?\b|garden|furniture|decor|mattress|cleaning|appliance|kitchen ?ware|paint|home/, { home: 1, food: 0.4, family: 0.4, vlogs: 0.4 }],
  [/baby|diaper|toy|kids|parent/, { family: 1, vlogs: 0.5, health: 0.4 }],
  [/road safety|helmet|driving|\bcar\b|bike|scooter|\bev\b|tyre|motor/, { autos: 1, travel: 0.5, tech: 0.4 }],
  [/pet\b|dog|cat food|pets/, { pets: 1, vlogs: 0.4 }],
  [/\bapp\b/, { tech: 0.6 }],
  [/movie|web series|streaming|ott\b|film/, { film: 1, comedy: 0.6, music: 0.5 }],
  [/song|album|concert|music/, { music: 1, comedy: 0.4, vlogs: 0.4 }],
  [/medicine|health|vitamin|clinic|wellness/, { health: 1, fitness: 0.7, food: 0.3 }],
];
const PEOPLE = [
  [/college|student|campus|gen ?z|teen|young/, { study: 0.3, vlogs: 0.3, comedy: 0.2 }, ["family"], "college students"],
  [/mother|mom|parent|famil/, { family: 0.8, home: 0.5, food: 0.5 }, [], "families"],
  [/gamer/, { gaming: 0.9 }, [], "gamers"],
  [/office|professional|working (men|women|people)/, { money: 0.5, motivation: 0.5, tech: 0.4 }, ["family"], "working people"],
  [/athlete|runner|cricket fan|sports fan/, { sports: 0.8, fitness: 0.6 }, [], "sports fans"],
  [/travell?er/, { travel: 0.8 }, [], "travellers"],
  [/women|girls/, { beauty: 0.5, fashion: 0.5 }, [], "women"],
];
export const TOPIC_WORDS = {
  beauty: /beauty|skin ?care|make ?up/, fashion: /fashion/, fitness: /fitness|gym/, health: /health/, food: /food|cooking/,
  travel: /travel/, study: /stud(y|ies|ying)|education|exam/, money: /finance|money/, tech: /tech/, gaming: /gam(ing|ers?|es)\b/,
  home: /home|diy|decor/, comedy: /comedy|comedian|funny|prank/, family: /famil|kids|children/, music: /music|songs?/,
  sports: /sports?|cricket/, motivation: /motivation/, film: /film|movie/, vlogs: /vlog/, autos: /cars?\b|bikes?\b/, pets: /pets?\b/,
};
const REGIONS = [[/south ind/, ["tamil", "telugu", "malayalam", "kannada"]], [/tamil ?nadu|chennai/, ["tamil"]], [/kerala|kochi/, ["malayalam"]],
  [/karnataka|bengaluru|bangalore/, ["kannada"]], [/andhra|telangana|hyderabad/, ["telugu"]], [/west bengal|kolkata/, ["bengali"]],
  [/gujarat\b|ahmedabad/, ["gujarati"]], [/punjab\b|ludhiana/, ["punjabi"]], [/hinglish|north ind/, ["hindi"]]];
const LANGS = ["hindi", "bengali", "telugu", "tamil", "malayalam", "punjabi", "gujarati", "kannada", "english"];
const list = s => s.replace(/,/g, "");

export function money(text) {
  const t = list(text.toLowerCase());
  const m = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(crores?|cr\b|lakhs?|lacs?|l\b|k\b|thousand|million|m\b)/);
  if (m) {
    const u = m[2], k = /^cr/.test(u) ? 1e7 : /^(la|l)/.test(u) ? 1e5 : /^(k|t)/.test(u) ? 1e3 : 1e6;
    return Math.round(+m[1] * k);
  }
  const p = t.match(/(?:₹|rs\.?|inr|budget(?: of| is| to)?|to|have|spend)\s*(\d{4,})/);
  return p ? +p[1] : null;
}

const topicsIn = t => Object.keys(TOPIC_WORDS).filter(k => TOPIC_WORDS[k].test(t));
const langsIn = t => [...new Set([...LANGS.filter(l => new RegExp(`\\b${l}\\b`).test(t)), ...REGIONS.flatMap(([rx, ls]) => rx.test(t) ? ls : [])])];

export function readGoal(text) {
  const t = text.toLowerCase(), topics = {}, avoid = new Set(), who = [];
  const [main, ...no] = t.split(/\b(?:avoid(?:ing)?|but not|except|no )\b/);
  const add = (o, k = 1) => { for (const [n, w] of Object.entries(o)) topics[n] = Math.max(topics[n] || 0, w * k); };
  let product = false;
  for (const [rx, o] of PRODUCTS) if (rx.test(main)) { add(o, product ? 0.8 : 1); product = true; }
  for (const [rx, o, a, name] of PEOPLE) if (rx.test(main)) { add(o); a.forEach(x => avoid.add(x)); who.push(name); }
  // Nothing I know was named: fall back to any topic mentioned.
  if (!product && !who.length) topicsIn(main).forEach(x => { topics[x] = 1; product = true; });
  no.forEach(n => topicsIn(n).forEach(x => avoid.add(x)));
  if (topics.family === 1) avoid.delete("family");
  avoid.forEach(a => delete topics[a]);
  const abroad = /\b(usa?|america|uk|britain|europe|global|worldwide|canada|australia)\b/.test(main.replace(/\bus\b(?= (to|a|with))/g, ""));
  let langs = langsIn(main);
  if (langs.includes("hindi")) langs = [...langs, "indian-latin"];
  return {
    goal: text.trim(), budget: money(text), topics, avoid: [...avoid], who, understood: product || who.length > 0,
    market: abroad ? "abroad" : "india", languages: langs, care: /safe|low risk|careful|reliable/.test(t) ? "safe" : "balanced",
    maxPerView: 3, maxShare: 0.3, maxCreators: 10, maxFollowers: null, minFollowers: null, without: [], must: [],
  };
}

// One question at most, and only when the answer would change the plan.
export function question(b) {
  if (!b.understood) return { need: "goal", text: "I can't place that product yet. What do its buyers like to watch, for example food, home and DIY, sports or tech?" };
  if (!b.budget) return { need: "budget", text: "What is the budget? It decides how many creators you can back." };
  if (b.budget < 10000) return { need: "budget", text: "That is below the cheapest creator I would suggest. What is the most you could spend?" };
  return null;
}

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

// Read a push-back. Returns { brief, note } for a change, { ask } for a question, or { unclear }.
export function readReply(text, brief) {
  const t = text.toLowerCase().trim().replace(/\b(more|less|the|my|our|save|put|spend|same) money\b/g, "$1 budget"), b = structuredClone(brief), notes = [];
  const ids = [...t.matchAll(/(?:creator|#)\s*#?(\d{1,4})\b/g)].map(m => m[1].padStart(4, "0"));
  // "What if" is a question: the answer compares, and nothing changes until the manager says so.
  const what = t.match(/^(?:and )?what (?:if|would happen if|happens if|about if)\b(.*)/);
  if (what) { const r = readReply(what[1], brief); return r.brief ? { ask: "whatif", brief: r.brief, note: r.note } : { unclear: true }; }
  if (/^(approve|approved|looks good|go ahead|yes,? go|ship it|i approve)/.test(t)) return { approve: true };
  if (/why not|what about|why (isn't|is not|didn't|did not)/.test(t)) return ids.length ? { ask: "whynot", id: ids[0] } : { ask: "famous" };
  if (/^why\b.*creator|explain/.test(t) && ids.length) return { ask: "why", id: ids[0] };
  if (/riskiest|biggest risk|most risky|which .*(risk|worr)|who .*(risk|worr)/.test(t)) return { ask: "riskiest" };
  if (/(unspent|left ?over|not spend|didn't you spend|held back|holding back)/.test(t)) return { ask: "unspent" };
  if (/who are they|real name|their names?|contact|which channel/.test(t)) return { ask: "names" };
  if (/(where|how) (did|do) (you|this|the).*(price|cost)|are (these|the) prices|real prices/.test(t)) return { ask: "prices" };
  if (/most.followed|biggest names|celebrit/.test(t) && !/^(only|use|pick|add)/.test(t)) return { ask: "followed" };
  if (/what did you assume|assum(e|ptions)|understood/.test(t)) return { ask: "assumptions" };
  if (/^(undo|go back|revert|previous version)/.test(t)) return { ask: "undo" };
  if (/^(ok(ay)?|thanks?( you)?|great|nice|cool|fine|got it)[.! ]*$/.test(t)) return { ask: "thanks" };
  if (/too expensive|too much money|costs? too much|cheaper/.test(t) && !money(text)) return { ask: "expensive" };
  if (/^why (these|them|this plan)|not convinced|convince me|don't believe|why should i/.test(t)) return { ask: "case" };
  if (/(women|woman|female|male|men|girls?|boys?) (creators?|influencers?)|how old|age group/.test(t)) return { ask: "unknown" };
  if (/wrong|risk|how sure|confiden/.test(t) && !/less|safer|lower/.test(t)) return { ask: "sure" };
  if (ids.length) {
    if (/remove|drop|without|exclude|don't (want|like|trust)|do not (want|like|trust)|not creator|replace|swap out|lose/.test(t)) {
      ids.forEach(i => { if (!b.without.includes(i)) b.without.push(i); });
      b.must = b.must.filter(i => !ids.includes(i)); notes.push(`left out Creator ${ids.join(", ")}`);
    } else if (/add|include|keep|want|use|back|insist|must/.test(t)) {
      ids.forEach(i => { if (!b.must.includes(i)) b.must.push(i); });
      b.without = b.without.filter(i => !ids.includes(i)); notes.push(`made sure Creator ${ids.join(", ")} is in`);
    }
    return notes.length ? { brief: b, note: notes } : { ask: "why", id: ids[0] };
  }
  const amount = money(text), by = t.match(/(cut|reduce|increase|raise|lower)\b.*\bby\b/);
  const pct = t.match(/(\d+)\s*(%|percent)/);
  const more = t.match(/(\d+)\s*(?:%|percent) (more|extra|less|fewer)/);
  if (more) { b.budget = Math.round(b.budget * (1 + (/more|extra/.test(more[2]) ? 1 : -1) * more[1] / 100)); notes.push("changed the budget"); }
  else if (by && (pct || amount)) {
    const sign = /increase|raise/.test(by[1]) ? 1 : -1;
    b.budget = Math.round(pct ? b.budget * (1 + sign * pct[1] / 100) : b.budget + sign * amount);
    notes.push("changed the budget");
  } else if (amount) { b.budget = amount; notes.push("changed the budget"); }
  const few = t.match(/(?:only|at most|max(?:imum)?|up to|no more than|just)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:creators?|people|names)?/);
  if (few && !amount) { b.maxCreators = Math.max(1, Math.min(15, +few[1] || NUM[few[1]])); notes.push(`limited the plan to ${b.maxCreators} creators`); }
  else if (/fewer (creators|people)|too many/.test(t)) { b.maxCreators = Math.max(1, Math.ceil(b.maxCreators / 2)); b.maxShare = Math.max(b.maxShare, 0.4); notes.push(`limited the plan to ${b.maxCreators} creators`); }
  else if (/more creators|spread|too few/.test(t)) { b.maxCreators = 15; b.maxShare = 0.15; notes.push("spread the money over more creators"); }
  if (/safer|less risk|lower risk|more (certain|reliable)|play it safe|too risky/.test(t)) { b.care = "safe"; notes.push("favoured steadier creators"); }
  if (/bolder|take more risk|bigger bets/.test(t)) { b.care = "balanced"; b.maxShare = 0.45; notes.push("allowed bigger bets"); }
  if (/small(er)? creators|micro|rising|unknown|less famous/.test(t)) { b.maxFollowers = 200000; b.minFollowers = null; notes.push("kept to creators with up to 2 lakh followers"); }
  if (/any size/.test(t)) { b.maxFollowers = b.minFollowers = null; notes.push("allowed creators of any size"); }
  if (/big(ger)? (names?|creators)|only famous|well.known|larger creators/.test(t)) { b.minFollowers = 1000000; b.maxFollowers = null; notes.push("kept to creators with at least 10 lakh followers"); }
  if (/spend (it )?all|whole budget|use (all|everything)|full budget/.test(t)) { b.maxPerView = 1000; notes.push("stopped holding money back"); }
  const langs = langsIn(t);
  if (langs.length) {
    b.languages = [...langs, ...(langs.includes("hindi") ? ["indian-latin"] : [])];
    notes.push(`kept to ${langs.map(l => l[0].toUpperCase() + l.slice(1)).join(" and ")} creators`);
  } else if (/any language|all languages/.test(t)) { b.languages = []; notes.push("allowed any language"); }
  const topics = topicsIn(t);
  if (topics.length) {
    if (/\b(no|not|nobody|none|avoid|without|less|drop|remove|don't|stop)\b/.test(t)) {
      topics.forEach(x => { delete b.topics[x]; if (!b.avoid.includes(x)) b.avoid.push(x); });
      notes.push(`avoided ${topics.join(" and ")}`);
    } else {
      const only = /\bonly\b|just\b/.test(t);
      if (only) b.topics = {};
      topics.forEach(x => { b.topics[x] = 1; b.avoid = b.avoid.filter(y => y !== x); });
      notes.push(`${only ? "kept to" : "favoured"} ${topics.join(" and ")}`);
    }
  }
  return notes.length ? { brief: b, note: notes } : { unclear: true };
}
