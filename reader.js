import { english, englishWords, isHinglish } from "./hinglish.js";
import { rupees } from "./engine.js";
// Turn plain sentences into a brief, and push-back into changes. Works without a language model.
// Each entry: words at the start of which a match counts, then how well each topic suits buyers (a judgement).
const PRODUCTS = [
  ["sun ?screen|spf|skin|face ?(wash|pack|cream)|moisturi|serum|cosmetic|make ?up|lipstick|kajal|shampoo|conditioner|hair|beauty|perfume|fragrance|deo(dorant)?\\b|soap|body ?(wash|lotion)|salon|henna|mehndi|nail (art|polish)|razor|shaving|trimmer|beard|groom", { beauty: 1, fashion: 0.7, vlogs: 0.4, health: 0.4 }],
  ["tailor|cloth|fashion|apparel|kurt[ai]|saree|dupatta|sherwani|handloom|khadi|fabric|boutique|socks|lehenga|ethnic wear|t-?shirt|jeans|dress|hoodie|shoes?\\b|sneaker|jackets?\\b|sweater|coat\\b|footwear|sandal|jewel|watch(es)?\\b|handbag|bags?\\b|backpack|sunglass|eyewear|wallets\\b|leather|belts?\\b|bangle|bracelet|lingerie|innerwear", { fashion: 1, beauty: 0.7, vlogs: 0.5, travel: 0.4 }],
  ["protein|supplement|gym|fitness|yoga|workout|sportswear|activewear|treadmill|weight loss", { fitness: 1, health: 0.8, motivation: 0.6, sports: 0.5 }],
  ["vegetable|eater(y|ies)|pizzeria|snack|chocolate|biscuit|cookie|noodle|pasta|namkeen|chips|pickle|achaar|papad|sweets?\\b|mithai|cake|baker|bread|honey|jaggery|sugar\\b(?! ?free)|ghee|paneer|millet|cereal|oats|sauce|ketchup|chutney|tiffin|cloud kitchen|cafe|drink|juice|coffee|chai|tea\\b|restaurant|food|masala|spice|ice ?cream|soda|beverage|milk|dairy|grocer|biryani|dosa|pizza|burger|kebab|meat|chicken|fish\\b|eggs?\\b|vegan|plant.based|fruits?\\b|mango|dry ?fruits?|nuts?\\b|groundnut|(cooking|olive|mustard|coconut|groundnut) oil|saffron|caterer|canteen|dhaba|kombucha|water bottles?|atta|rice\\b", { food: 1, vlogs: 0.6, comedy: 0.5, travel: 0.4 }],
  ["courses?\\b|ed-?tech|exams?\\b|jee\\b|neet\\b|upsc|test series|tutor|tuition|coaching|learn|school|books?\\b|stationer|pens?\\b|notebook|english speaking|scholarship|mba\\b|degree|college\\b(?! (students?|kids|girls|boys|crowd|audience|going))|university|admission", { study: 1, motivation: 0.7, money: 0.4 }],
  ["coding|programming|developer|bootcamp", { tech: 1, study: 0.7 }],
  ["cricket|football|badminton|bats?\\b|racket|jersey|sports?\\b", { sports: 1, fitness: 0.5, vlogs: 0.3 }],
  ["(smart)?phone|mobile (phone|repair)|laptop|ear ?(bud|phone)|headphone|gadget|software|saas|tablet|charger|power ?bank|smart ?(watch|tv|home)|camera|speaker|router|printer|\\bai\\b|electronics|bluetooth|gps\\b|drone|telescope|cover for phone|projector", { tech: 1, gaming: 0.6, study: 0.4 }],
  ["financ(e|ial)|payments?\\b|cash ?back|debit|bank(ing)?\\b|loan|credit card|insurance|life policy|term (life|plan)|polic(y|ies)\\b|crypto|invest|mutual fund|fintech|upi\\b|trading|saving|budgeting|expense|tax\\b|gold\\b|stocks?\\b|wallet\\b", { money: 1, study: 0.4, motivation: 0.4 }],
  ["video ?game|e-?sport|gaming|console|mobile game|board game|chess|carrom|puzzle", { gaming: 1, tech: 0.6, comedy: 0.4 }],
  ["hotel|hostel|homestay|flight|travel|luggage|suitcase|holiday|resort|touris|trek|cab\\b|bus ticket", { travel: 1, vlogs: 0.7, food: 0.4 }],
  ["candle|hand-?(made|woven|carved|painted|crafted)|basket|statue|sculpture|ceramic|porcelain|lantern|craft|resin|art class|plants?\\b(?!.based)|garden|furniture|sofa|decor|mattress|bed ?(sheet|ding)|pillow|curtain|clean|detergent|appliance|mixer|cook(ware|er)|kitchen|utensil|air fryer|fans?\\b|mosquito|cooler|air condition|purifier|repellent|paints?\\b|tiles?\\b|home|interior|real estate|flats?\\b|apartment|solar|cement|plumb|bulbs?\\b|lights?\\b|lamp|laundry|torch|incense|agarbatti|umbrella|carpet|clay|pottery|bottles?\\b", { home: 1, food: 0.4, family: 0.4, vlogs: 0.4 }],
  ["baby|babies|diaper|toys?\\b|kids\\b(?! to know)|stroller|pram|preschool|rakhi|pregnan|maternity", { family: 1, vlogs: 0.5, health: 0.4 }],
  ["rickshaw|auto workshop|garage|mechanic|road safety|helmet|driving|cars?\\b|(motor)?bikes?\\b|scooter|scooty|evs?\\b|electric vehicle|tyre|motor|tractor|trucks?\\b|car wash|petrol", { autos: 1, travel: 0.5, tech: 0.4 }],
  ["veterinar|pets?\\b|dogs?\\b|cats?\\b|aquarium", { pets: 1, vlogs: 0.4 }],
  ["wedding|bridal|mehendi", { fashion: 1, beauty: 0.8, vlogs: 0.5 }],
  ["dating|matrimon|social app|messaging", { vlogs: 1, comedy: 0.8, fashion: 0.5, music: 0.4 }],
  ["spiritual|chanting|astrolog|temple|puja|pooja", { motivation: 1, vlogs: 0.5 }],
  ["apps?\\b", { tech: 0.6 }, true],
  ["comedy|stand.?up|open mic", { comedy: 1, vlogs: 0.4, film: 0.3 }],
  ["farm|agri|fertili[sz]er|seeds?\\b|irrigation", { home: 0.8, autos: 0.6, food: 0.5, vlogs: 0.5 }],
  ["movie|web series|streaming|ott\\b|film|theatre", { film: 1, comedy: 0.6, music: 0.5 }],
  ["songs?\\b|album|concert|music|guitar|podcast", { music: 1, comedy: 0.4, vlogs: 0.4 }],
  ["medicine|health|vitamin|clinic|hospital|doctor|hearing aid|spectacles|wellness|ayurved|diabet|sugar ?free|sanitary|menstrual|period (care|pads?)|(\\w+ )?tooth|meditat|physio|oral care|dental|mouthwash|blood|therapy|massage|spa\\b|healing|mental", { health: 1, fitness: 0.7, food: 0.3, vlogs: 0.3 }],
].map(([words, topics, vague]) => [new RegExp(`\\b(?:${words})`), topics, vague]);
const PEOPLE = [
  [/college (students?|kids|girls|boys|crowd|audience|going)|student|campus|gen ?z|teen|young/, { study: 0.3, vlogs: 0.3, comedy: 0.2 }, ["family"], "college students"],
  [/for (mothers|moms|mums|parents)|(new|young|working|busy) (mothers|moms|mums|parents)|famil|newlywed|couples|housewi|homemaker/, { family: 0.8, home: 0.5, food: 0.5 }, [], "families"],
  [/gamer/, { gaming: 0.9 }, [], "gamers"],
  [/office|professional|working (men|women|people)|first.?jobber|employee|freelanc|founder|small business/, { money: 0.5, motivation: 0.5, tech: 0.4 }, ["family"], "working people"],
  [/athlete|runner|cricket fan|sports fan/, { sports: 0.8, fitness: 0.6 }, [], "sports fans"],
  [/travell?er/, { travel: 0.8 }, [], "travellers"],
  [/women|girls/, { beauty: 0.5, fashion: 0.5 }, [], "women"],
];
export const TOPIC_WORDS = {
  beauty: /beauty|skin ?care|make ?up/, fashion: /fashion/, fitness: /fitness|gym/, health: /health/, food: /food|cooking/,
  travel: /travel/, study: /stud(y|ies|ying)|education|exams?\b/, money: /finance|money/, tech: /tech/, gaming: /gam(ing|ers?|es)\b/,
  home: /home|diy|decor/, comedy: /comedy|comedian|funny|prank/, family: /famil|kids|children/, music: /music|songs?/,
  sports: /sports?|cricket/, motivation: /motivation/, film: /film|movie/, vlogs: /vlog/, autos: /cars?\b|bikes?\b/, pets: /pets?\b/,
};
const REGIONS = [[/south(ern)? ind|southern (region|state|language)/, ["tamil", "telugu", "malayalam", "kannada"]], [/tamil ?nadu|chennai/, ["tamil"]], [/kerala|kochi/, ["malayalam"]],
  [/karnataka|bengaluru|bangalore/, ["kannada"]], [/andhra|telangana|hyderabad/, ["telugu"]], [/west bengal|kolkata/, ["bengali"]],
  [/gujarat\b|ahmedabad/, ["gujarati"]], [/punjab\b|ludhiana/, ["punjabi"]], [/hinglish|north ind/, ["hindi"]]];
// Things a goal may ask for that the data cannot separate. The plan says so instead of ignoring them.
const CANNOT = [[/marathi|maharashtra|mumbai|pune\b/, "Marathi creators"], [/\bodia|odisha/, "Odia creators"], [/assam/, "Assamese creators"], [/bhojpuri|bihar/, "Bhojpuri creators"],
  [/tier.?(2|3|two|three)|small towns?|rural|villages?|farmers?/, "small-town or rural viewers"], [/\b(men|women|boys|girls|male|female)\b/, "viewers by gender"],
  [/\b(aged?|above|over|under) \d\d\b|senior citizen|elderly/, "viewers by age"], [/instagram|reels?\b|insta\b/, "Instagram accounts, only YouTube"]];
const MOST = 40;      // creators in one plan
const AIMS = /\b(sales?|orders?|downloads?|installs?|sign.?ups?|leads?|customers|bookings?|conversions?|roi|return on|revenue)\b/;
const LANGS = ["hindi", "bengali", "telugu", "tamil", "malayalam", "punjabi", "gujarati", "kannada", "english"];
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, "twenty five": 25, thirty: 30, forty: 40, fifty: 50, hundred: 100 };
const COUNTED = "(?:total |more |expected )?(?:views?|viewers|followers?|subscribers?|subs|fans?|likes|people|impressions|downloads|users|customers|orders)";
// Digits without commas, number words before a unit, and "10-15 lakh" read as its upper end.
const list = s => s.replace(/,/g, "").replace(/\b(half) a (crore|lakh|million)/g, "0.5 $2").replace(/\ban? (crore|lakh|million)/g, "1 $1")
  .replace(new RegExp(`\\b(${Object.keys(NUM).sort((a, b) => b.length - a.length).join("|")})(?= (?:crore|lakh|lac|thousand|million))`, "g"), w => NUM[w])
  .replace(/\d+(?:\.\d+)?\s*(?:-|–|to|or)\s*(?=₹?\d+(?:\.\d+)?\s*(?:crore|cr\b|lakh|lac|l\b|k\b))/g, "");
const CROWD = `(\\d+(?:\\.\\d+)?)\\s*(crores?|cr|lakhs?|lacs?|l|k|thousand|million|m)?\\s+${COUNTED}`;      // "1 crore views" is not money
const amounts = t => t.match(new RegExp(CROWD));
function size(n, u = "") { return Math.round(+n * (/^cr/.test(u) ? 1e7 : /^l/.test(u) ? 1e5 : /^(k|t)/.test(u) ? 1e3 : /^m/.test(u) ? 1e6 : 1)); }

// Dollar figures are never read as rupees and never converted; the page asks for rupees instead.
const DOLLARS = /(?:us\$|\$|\busd\b)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:k|lakhs?|thousand|million|m)\b)?|\d[\d,]*(?:\.\d+)?\s*(?:(?:k|lakhs?|thousand|million|m)\b\s*)?(?:\$|(?:us )?dollars?\b|usd\b|bucks\b)/gi;
const inDollars = t => t.search(DOLLARS) >= 0 && !money(t);
// A message that is only a figure: "make it 8000", "₹500". With no words or ₹ it needs five digits, so a creator number is never money.
const FIGURE = /^(?:(?:please|ok|okay|then|just|and|so),? )*((?:make (?:it|that|the budget)|(?:set|change|cut|reduce|lower|bring|raise|increase) (?:it|that|the budget|budget|our budget|my budget)(?: down| up)? to|budget(?: is| of| to|:)?) *)?(₹|rs\.?|inr)? *(\d+)(?: rupees| total| instead| please)*[.!?]*$/;

export function money(text) {
  const t = list(text.toLowerCase().replace(DOLLARS, " ")).replace(new RegExp(CROWD, "g"), " ");
  const m = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(crores?|cr\b|lakhs?|lacs?|l\b|k\b|thousand|million|m\b)/);
  if (m) return size(m[1], m[2]);
  const p = t.match(/(?:₹|rs\.?|inr|budget(?: of| is| to)?|to|have|spend|be|pay)\s*(\d{4,})/) || t.match(/\buse\s*(\d{5,})/) || t.match(/\b(\d{5,}) (?:total|budget|rupees|in total)/);
  if (p) return +p[1];
  const f = t.trim().match(FIGURE);
  return f && f[3].length >= (f[1] || f[2] ? 3 : 5) ? +f[3] : null;
}

const topicsIn = t => Object.keys(TOPIC_WORDS).filter(k => TOPIC_WORDS[k].test(t));
const langsIn = t => [...new Set([...LANGS.filter(l => new RegExp(`\\b${l}\\b`).test(t)), ...REGIONS.flatMap(([rx, ls]) => rx.test(t) ? ls : [])])];

// "We are not a beauty brand" and "we don't sell soap" name what the product is not.
const NOT_OURS = /\b(?:not|isn'?t|aren'?t) (?:a|an|another|about|selling) (?:[\w-]+ ){0,3}?(?:brand|company|business|product|shop|store|app|line)\b|\b(?:not|isn'?t|aren'?t) (?:a |an )?[\w-]+(?=\s*(?:[,.;!?]|$))|\b(?:do not|don'?t|does not|doesn'?t|never|not) sell(?:ing)? [^,.;!?]*?(?=[,.;!?]|\bbut\b|\bwe\b|$)/g;

export function readGoal(text) {
  const t = isHinglish(text) ? englishWords(text) : text.toLowerCase(), topics = {}, avoid = new Set(), who = [];
  const [main, ...no] = t.replace(/[’‘]/g, "'").replace(NOT_OURS, " ").split(/\b(?:avoid(?:ing)?|but not|except|no )\b/);
  const add = (o, k = 1) => { for (const [n, w] of Object.entries(o)) topics[n] = Math.max(topics[n] || 0, w * k); };
  let product = false;
  for (const [rx, o, vague] of PRODUCTS) if (rx.test(main)) { add(o, product ? 0.8 : 1); product ||= !vague; }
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
    goal: text.trim(), budget: money(text), topics, avoid: [...avoid], who, product, understood: product || who.length > 0,
    market: abroad ? "abroad" : "india", languages: langs, care: /safe|low risk|careful|reliable/.test(t) ? "safe" : "balanced",
    maxPerView: 3, maxPay: null, maxShare: 0.3, maxCreators: 10, maxFollowers: null, minFollowers: null, without: [], must: [],
    cannot: CANNOT.filter(([rx]) => rx.test(t)).map(x => x[1]), aim: (t.match(AIMS) || [])[0] || null,
  };
}

// "food creators" and "focus on comedy" say whom to back, not what is being sold.
const SOME = `(?:${Object.values(TOPIC_WORDS).map(r => `(?:${r.source})`).join("|")})\\w*`, SEVERAL = `${SOME}(?:(?:\\s*[,&]|\\s+(?:and|or))\\s*${SOME})*`;
const FOR_CREATORS = new RegExp(`\\b(?:${SEVERAL} (?:creators?|influencers?|youtubers?|channels?)|(?:creators?|influencers?) (?:who|that) (?:do|make|post) ${SEVERAL}|(?:focus(?:ing)? on|prefer(?:ably)?|stick(?:ing)? to) ${SEVERAL})\\b`, "gi");

const BUDGET_ONLY = /^(?:\W|\d|(?:our|the|budget|is|it|its|we|have|can|spend|about|around|up|to|at|most|max(?:imum)?|only|total|rs|inr|lakhs?|lacs?|crores?|cr|k|l|thousand|million|rupees)(?![a-z]))*$/i;
// The goal after answering a question. A different product given with the budget replaces the old one.
export function answer(pending, text) {
  if (!pending) return readGoal(text);
  const rest = pending.need === "budget" ? text.replace(FOR_CREATORS, " ") : text, fresh = readGoal(rest), main = b => Object.keys(b.topics).filter(k => b.topics[k] === 1);
  const replaced = pending.need === "budget" && fresh.product && !main(fresh).some(k => main(readGoal(pending.goal)).includes(k));
  let b = replaced ? fresh : readGoal(pending.goal + ". " + rest);
  if (pending.need === "budget") b.budget = money(text) || b.budget || money("₹" + text.replace(/[₹,\s]/g, ""));
  // The plan page quotes the goal, so a reply that only names the budget is left off it.
  if (!replaced) b.goal = pending.need === "budget" && b.budget && BUDGET_ONLY.test(text) ? pending.goal : `${pending.goal}. ${text}`.trim();
  if (rest !== text) b = { ...(readReply(text, b).brief || b), budget: b.budget };
  return b;
}

// A whole reply of yes or no to a pending suggestion. "okay but cut the budget" is neither.
export function yesNo(text) {
  const t = text.trim();
  if (/^((yes|ok|okay|sure|please|(and )?(do (it|that)|go ahead|go for it|go|add (them|her|him)( anyway)?|change (it|the plan)|show me that plan|switch (to it|to that plan|the plan))|sounds good)\b[\s,.!]*)+$/i.test(t)) return "yes";
  return /^no(pe)?([\s,.!]+(no|thanks|thank you|keep (the|this) plan))*[\s.!]*$/i.test(t) ? "no" : null;
}

// One question at most, and only when the answer would change the plan. `min` is the smallest budget that gets a plan.
export function question(b, min = 10000) {
  if (!b.understood) return { need: "goal", text: "I can't place that product yet. What do its buyers like to watch, for example food, home and DIY, sports or tech?" };
  if (!b.budget) return { need: "budget", text: inDollars(b.goal) ? "The budget must be in rupees; I don't convert currencies. What is it in rupees?" : "What is the budget? It decides how many creators you can back." };
  if (b.budget < min) return { need: "budget", text: `${rupees(b.budget)} is too small to plan with. The minimum for this goal is ${rupees(min)}. What is the most you could spend?` };
  return null;
}


// Read a push-back. Returns { brief, note } for a change, { ask } for a question, or { unclear }.
// "Tell me if 5 lakh would work" and "I wonder whether we should drop 0110" ask; they don't instruct.
const WONDER = /^(?:(?:and|so|but|also|hey|please|can you|could you),? )*(?:tell me|let me know|i(?:'m| am| was)? wonder(?:ing)?|wondering|(?:(?:i'm|i am) )?(?:not sure|unsure|curious))\b[^.;]*?\b(?:if|whether)\b/i;
// `order` is the plan's creator numbers from the most to the least money, so "the second one" can be placed.
function single(text, brief, order) {
  const r = understood(text, brief, order);
  // Something the data can't separate is named, not answered with unrelated suggestions.
  const cannot = r.unclear ? CANNOT.filter(([rx]) => rx.test(text.toLowerCase())).map(x => x[1]) : [];
  if (cannot.length) return { ask: "cannot", names: cannot };
  // A question never changes the plan by itself: show what would happen, and let the manager choose.
  // So does a change that moves the budget more than threefold: it is likelier to be a misreading.
  // Asking me to check something is not an instruction to change it. Leave it to the second reader.
  if (r.brief && !r.ask && /^(please )?(check|verify|confirm|clarify|review|specify|see (if|whether)|ensure|make sure)\b/i.test(text.trim()) && !idsIn(text.toLowerCase(), order).length) return { unclear: true };
  const times = r.brief && !r.ask ? r.brief.budget / brief.budget : 1;
  if (times < 1 / 3 || times > 3) return r.brief.budget < 10000 ? { ask: "toosmall", brief: r.brief } : { ask: "whatif", brief: r.brief, note: r.note };
  if (r.brief && !r.ask && WONDER.test(text.trim())) return { ask: "whatif", brief: r.brief, note: r.note };
  if (r.brief && !r.ask && /^(and |so |but |hey,? |maybe )?((have|has|had) (you|we|i|they)|am i|any chance|is|are|was|do (they|these|the|we|you|i|our)|does|did|should|shall|would|will|whats?|who|whos|why|how|which|when|where|(can|could) (we|i))\b/.test(text.toLowerCase().trim().replace(/['’]/g, ""))
    || r.brief && !r.ask && /\?\s*$/.test(text) && !/^(please|(can|could) you)\b/i.test(text.trim()))
    return { ask: "whatif", brief: r.brief, note: r.note };
  return r;
}
// "Not 9.9 lakh" and "we can't afford 9.9 lakh" name a figure to leave behind, not one to use.
const OLD = /\b(?:not|instead of|rather than|from|can'?t afford|cannot afford|don'?t have|do not have)\s+(?:₹|rs\.?)?\s*(?:\d[\d.,]*\s*(?:crores?|lakhs?|lacs?|k|l)\b|\d[\d,]{4,})/gi;
// Negated requests are read here, once, so that no rule further down can carry out what was refused.
const NEVER = "(?:never|don'?t|do not|does not|doesn'?t|did not|didn'?t|can'?t|cannot|can not|won'?t|will not|would not|wouldn'?t|should not|shouldn'?t|must not|mustn'?t|not|no need|(?:no|stop|against)(?= \\w+ing\\b)|neither|without)";
const FILLER = "(?:,? (?:ever|you|we|i|me|us|to|want|wanna|need|have|going|plan|please|just|actually|really|and|should))*,?";
const REMOVE = "drop(?:s|ped|ping)?|remov(?:e|es|ed|ing)|cut(?:s|ting)?|exclud(?:e|ed|ing)|skip(?:ped|ping)?|los(?:e|ing)|avoid(?:ed|ing)?|leav(?:e|ing)|get(?:ting)? rid|tak(?:e|ing) (?:out|off)|mind|replac(?:e|ing)|swap(?:ping)?|block(?:ing)?";
const CHOOSE = "add(?:ing)?|includ(?:e|ing)|keep(?:ing)?|us(?:e|ing)|pick(?:ing)?|choos(?:e|ing)|hir(?:e|ing)|back(?:ing)?";
const STEER = "spend(?:ing)?|put(?:ting)?|giv(?:e|ing)|go(?:ing)?|mak(?:e|ing)|focus(?:ing)?";
const OTHER = "play(?:ing)?|limit(?:ing)?|set(?:ting)?|rais(?:e|ing)|increas(?:e|ing)|reduc(?:e|ing)|lower(?:ing)?|trim(?:ming)?|shift(?:ing)?|mov(?:e|ing)|switch(?:ing)?|chang(?:e|ing)|tak(?:e|ing)|spread(?:ing)?|split(?:ting)?|halv(?:e|ing)|doubl(?:e|ing)|tripl(?:e|ing)|sav(?:e|ing)|cap(?:ping)?|pay(?:ing)?|allow(?:ing)?|restrict(?:ing)?|stick(?:ing)?|bring(?:ing)?|be";
const NEGATED = new RegExp(`\\b${NEVER}${FILLER} (${REMOVE}|${CHOOSE}|${STEER}|${OTHER})\\b`);
// "No more than" and "don't go over" set a ceiling, whatever the number counts.
const CEILING = new RegExp(`\\b(?:(?:no|not)(?: any)? (?:more|higher) than|not (?:over|above|exceeding)|${NEVER}${FILLER} (?:(?:spend|go|pay|use|put|be)(?: any)? (?:more than|over|above|beyond|past)|exceed|cross)|(?<!why )(?:nobody|none|no[ -]?one|no (?:single )?(?:creator|person|influencer)|${NEVER})\\b(?:(?!\\bmind\\b)[^.,;!?]){0,40}?\\b(?:(?:more|higher) than|(?:get|receive|earn|paid) (?:over|above)))(?![\\w'])`, "g");
const ONE_CREATOR = /\b(?:nobody|no[ -]?one|anyone|anybody|(?:any|no|each|every|a|per|one)(?: single| one)? (?:creator|person|influencer))\b/;
const ASKING = /^(why|how|who|what|which|when|where|(isn|aren|can|couldn|shouldn|wouldn|don)'?t (we|you|i|they|it))\b/;

// Returns nothing when the words are not negated, or when the ordinary rules read them correctly.
function refused(t, brief, order, ids, said) {
  const no = { ask: "declined", said };
  if (/\b(don't|do not|no need to) bother\b/.test(t)) return no;
  if (/\b(drop|remove|cut|exclude|skip|lose|get rid of)\b.*\b(every(one|body|thing)|all|anyone)\b.*\b(except|but|apart from|other than|besides)\b/.test(t)) return no;
  const verb = !ASKING.test(t) && t.match(NEGATED)?.[1];
  if (!verb) return;
  const is = list => new RegExp(`^(?:${list})$`).test(verb), b = structuredClone(brief);
  // "Don't add 0001 or drop 0110" refuses two different things.
  if (new RegExp(`\\b(?:or|nor) (?:${is(REMOVE) ? CHOOSE : REMOVE})\\b`).test(t)) return no;
  const topics = topicsIn(t.replace(/\bmoney\b/g, "")), figure = money(said) || /\b(budget|pay|payment|fee|posts?|more)\b|%/i.test(said);
  if (is(REMOVE)) {
    // "Don't drop 0110" keeps a creator who is in the plan.
    const kept = figure ? [] : ids.filter(i => order.includes(i) || b.without.includes(i));
    if (kept.length) {
      b.without = b.without.filter(i => !kept.includes(i)); b.must = [...new Set([...b.must, ...kept])];
      return { brief: b, note: [`kept Creator ${kept.join(", ")}`] };
    }
    const back = /\b(avoid|mind)/.test(verb) ? topics.filter(x => b.avoid.includes(x)) : [];
    if (!back.length) return no;
    b.avoid = b.avoid.filter(x => !back.includes(x)); back.forEach(x => { b.topics[x] = 0.5; });
    return { brief: b, note: [`allowed ${back.join(" and ")} again`] };
  }
  if (figure || is(OTHER) || /\b(only|just|less|fewer|out|off)\b/.test(t.split(verb)[1])) return no;
  if (ids.length) {
    if (!is(CHOOSE)) return no;
    b.without = [...new Set([...b.without, ...ids])]; b.must = b.must.filter(i => !ids.includes(i));
    return { brief: b, note: [`left out Creator ${ids.join(", ")}`] };
  }
  // "Don't use comedy" and "never include Tamil" are read below as leaving them out.
  if (!topics.length && !langsIn(t).length && !/\b(small|micro|tiny|unknown)/.test(t)) return no;
}
const idsIn = (t, order) => {
  const ids = [...t.matchAll(/(?:creator|#)\s*#?(\d{1,4})\b/g)].map(m => m[1].padStart(4, "0"));
  for (const m of t.matchAll(/(?<![₹\d,.])\b(\d{4})\b(?![,.]?\d)/g)) if ((order.includes(m[1]) || m[1][0] === "0") && !ids.includes(m[1])) ids.push(m[1]);
  // A bare number like 1085 is a creator when it follows a verb used for creators. No budget is that small.
  for (const m of t.matchAll(/\b(?:add|drop|keep|include|remove|swap|replace|with|for|use|instead of|about|not|why)\s+([1-9]\d{3})\b(?!,?\d|\s*(?:to|rs|rupees|more|extra|each|per|for|views|followers|subscribers|people|k\b|lakh))|^([1-9]\d{3}) (?:ki|ko|kyun?|hata)\b/g)) {
    const id = m[1] || m[2]; if (!/^20[12]\d$/.test(id) && !ids.includes(id)) ids.push(id);
  }
  return ids.sort((a, b) => t.indexOf(a) - t.indexOf(b));
};
const plain = (text, brief, order) => isHinglish(text) && !inDollars(text) ? asked(text, english(text, brief.budget, t => {
  const views = amounts(list(t)), amount = views && /views/.test(views[0]) ? size(views[1], views[2]) : money(t);
  return { ids: idsIn(t, order), topics: topicsIn(t.replace(/\bmoney\b/g, "")), langs: langsIn(t), amount, rupees: amount };
})) : text;
const asked = (was, now) => /\?\s*$|\bkya\b.*\b(sakt|chahiye)/i.test(was) && !/\?\s*$/.test(now) ? `${now}?` : now;

// One message can ask for several things. Cut it where a new instruction or question begins; anything else stays with
// the words before it, so "0110 and 0567" and "Hindi and Tamil" are never pulled apart.
const STARTS = /^(?:please |also |then |maybe |just |but |so |and )*(?:i wonder|i'?m wondering|never\b|don'?t\b|do not\b|without\b|drop|ask (?:them |him |her |for |to |every)|request|offer|remove|cut|reduce|lower|raise|increase|add|include|keep|use|swap|replace|switch|change|make|limit|avoid|no\b|only\b|skip|exclude|leave out|get rid|find|show|tell|give|explain|compare|summari[sz]e|focus|spend|play it|go (?:for|with|safer|bolder)|try|pick|move|shift|more\b|fewer|less\b|why|how|what|who|which|is\b|are\b|do\b|does|can|could|will|would|should|smaller|bigger|double|halve|set|bring|hold|stop|put|(?:₹|rs\.?)? ?\d[\d.,]* ?(?:lakhs?|crores?|l\b|k\b))/i;
function clauses(text) {
  const out = [];
  for (const raw of text.split(/(?<=[.;!?])\s+|\s*[;,]\s+(?:and |but |aur )?|\s+(?:and|(?<!\b(?:every(?:one|body|thing)|all|anyone) )but|then|while|plus|aur|lekin)\s+|\s+(?=without \w+ing\b)|(?<=\d|\blakhs?|\bcrores?|\bless)\s+(?=without creator\b)/i)) {
    const c = raw.trim();
    if (!c) continue;
    if (out.length && !STARTS.test(c) && !isHinglish(c)) out[out.length - 1] += `, ${c}`; else out.push(c);
  }
  return out;
}

// What the message named that the change left untouched. The page admits it instead of saying only "Done".
function overlooked(text, before, after, order, spoke) {
  const t = text.toLowerCase(), out = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const id of idsIn(t, order)) if (!after.without.includes(id) && !after.must.includes(id)) out.push(`Creator ${id}`);
  for (const k of topicsIn(t.replace(/\bmoney\b/g, ""))) if (before.topics[k] === after.topics[k] && !(after.topics[k] >= 0.8) && !after.avoid.includes(k)) out.push(k);
  if (!spoke && same(before.languages, after.languages)) out.push(...langsIn(t).filter(l => !after.languages.includes(l)).map(l => l[0].toUpperCase() + l.slice(1)));
  if (money(text.replace(OLD, " ")) && before.budget === after.budget && before.maxPay === after.maxPay && money(text) !== after.budget) out.push("the amount of money");
  return out;
}

// "I don't mind if you drop it" and "I wouldn't mind dropping it" are a yes, so the "don't" is taken out.
const CONSENT = /\b(?:don'?t|do not|wouldn'?t|would not) mind (?:if (?:you|we|they|i) |(?:(?:you|us) )?(?=(?:dropp|remov|cutt|skipp|exclud|replac|swapp|los)ing\b))/gi;
const PLAIN = { dropp: "drop", remov: "remove", cutt: "cut", skipp: "skip", exclud: "exclude", replac: "replace", swapp: "swap", los: "lose" };
const consented = text => text.search(CONSENT) < 0 ? text : text.replace(CONSENT, "").replace(/\b(dropp|remov|cutt|skipp|exclud|replac|swapp|los)ing\b/gi, (_, v) => PLAIN[v.toLowerCase()]);

// Other ways to forbid something, or to say who goes and who stays, put into the words the rules below read.
const ID = "((?:creator )?\\d{4})", MUST = "(?:really )?(?:must|should|has to|have to|needs to|can|gets to)";
const PHRASES = [[/\b(?:under|in) no (?:circumstances?|case)(?: (?:should|must|can) (?:we|you))?|\bon no account(?: (?:should|must|can) (?:we|you))?/gi, "never"],
  [/\bavoid (dropp|remov|cutt|skipp|exclud|replac|swapp|los)ing\b/gi, (_, v) => `not ${PLAIN[v.toLowerCase()]}`],
  [new RegExp(`\\b${ID} ${MUST} (?:go|leave)\\b`, "gi"), "drop $1"], [new RegExp(`\\b${ID} ${MUST} (?:stay|remain)\\b`, "gi"), "keep $1"],
  [/\bstop (?:paying|using|backing)(?= (?:creator )?\d{4}\b)/gi, "drop"]];
const phrased = text => PHRASES.reduce((t, [rx, to]) => t.replace(rx, to), text);

// Returns one reading, as before, or for a message with several parts:
// { brief, note } for the changes together, `asks` for the questions, `missed` for what was not acted on.
export function readReply(text, brief, order = []) {
  // "Do not, under any circumstances, drop 0110": the aside must not part the "not" from its verb.
  text = phrased(consented(text.replace(/[’‘]/g, "'").replace(new RegExp(`(\\b${NEVER}),[^,.;!?]*,`, "gi"), "$1")));
  const parts = clauses(text), finish = r => {
    if (r.brief && !r.ask) { const asked = (r.asks || []).map(a => a.id), m = [...(r.missed || []), ...overlooked((r.asks || []).reduce((s, a) => a.said ? s.replace(a.said, "") : s, text), brief, r.brief, order, (r.asks || []).some(a => a.ask === "languages")).filter(x => !asked.includes(x.slice(8)) && !(r.missed || []).some(y => y.toLowerCase().includes(x.toLowerCase().replace("creator ", ""))))]; if (m.length) r.missed = m; }
    return r;
  };
  if (parts.length > 1) {
    const wondering = /^(?:and |so )?what (?:if|about if|happens if)\b/i.test(text);
    let now = brief, ask = WONDER.test(text); const note = [], asks = [], missed = [];
    parts.forEach((c, i) => {
      const r = single(plain(wondering && i ? c.replace(/^(?:i|we) /i, "") : c, now, order), now, order);
      if (r.brief && !(r.ask && r.ask !== "whatif")) { now = r.brief; ask ||= r.ask === "whatif"; note.push(...r.note); }
      else if (r.ask && r.ask !== "thanks") asks.push(r);
      else if (r.approve) asks.push({ ask: "approvelater" });
      else if (r.unclear) missed.push(c);
    });
    const did = note.length > 0, kinds = asks.filter(a => a.ask !== "approvelater");
    if (!did && kinds.some(a => a.ask === "declined")) return { asks: kinds, missed };
    if (did && (note.length > 1 || kinds.length || missed.length || asks.length)) {
      const times = now.budget / brief.budget;
      if (now.budget < 10000) return { ask: "toosmall", brief: now };
      const r = { brief: now, note: [...new Set(note)] };
      if (ask || times < 1 / 3 || times > 3) r.ask = "whatif";
      if (asks.length) r.asks = asks;
      if (missed.length) r.missed = missed;
      return finish(r);
    }
    const left = missed.filter(c => /^(also |and |please )*(add|include|change|cut|reduce|raise|increase|drop|remove|make|use|focus|limit|request|ask|offer)\b/i.test(c));
    if (!did && kinds.length === 1 && left.length) return { asks: kinds, missed: left };
    if (!did && new Set(kinds.map(a => JSON.stringify(a))).size > 1) return { asks: kinds.slice(0, 3) };
  }
  return finish(single(plain(text, brief, order), brief, order));
}

function understood(text, brief, order) {
  if (inDollars(text)) return { ask: "dollars" };
  const all = money(text);
  text = text.replace(/[’‘]/g, "'").replace(OLD, " ");
  if (!/creator|#\s*\d|\b\d{4}\b/i.test(text.replace(/\d+ creators/gi, "")) && (all || /afford/i.test(text)) && /too (much|high|expensive)|afford|over (the |our |my )?budget|(seems|is|looks|bit) high/i.test(text) || all && !money(text) && /afford|too/i.test(text)) return { ask: "expensive" };
  const typed = text.toLowerCase().trim().replace(/\b(more|less|the|my|our|save|put|spend|same) money\b/g, "$1 budget"), t = typed.replace(CEILING, "at most"), b = structuredClone(brief), notes = [];
  const ids = idsIn(t, order);
  const spot = t.replace(/who('s| is)( the)? (cheapest|biggest|smallest)$/, "the $3 one").match(/\b(first|top|biggest|most expensive|costliest|second|third|fourth|fifth|last|cheapest|smallest)\b(?: \w+)? (one|creator|pick|name|person|guy)\b/);
  if (!ids.length && spot && order.length) {
    const i = { second: 1, third: 2, fourth: 3, fifth: 4, last: order.length - 1, cheapest: order.length - 1, smallest: order.length - 1 }[spot[1]] ?? 0;
    if (order[i]) ids.push(order[i]);
  }
  // "What if" is a question: the answer compares, and nothing changes until the manager says so.
  const what = t.match(/^(?:and )?what (?:if|would happen if|happens if|about if)\b(.*)/);
  if (/\b(flops?|fails?|bombs?|underperforms?|does badly|doesn't work)\b/.test(t)) return { ask: "flop", id: ids[0] || order[0] };
  const goal = amounts(list(t));
  if (/^why\b/.test(t) && ids.length && /\bviews\b/.test(t)) return { ask: "why", id: ids[0] };
  if (goal && !/payment|\bpay\b|\bfee\b/.test(t) && /views|viewers|impressions|people/.test(goal[0]) && !/creators? with|\bwith (at least|under|over)/.test(t)) return { ask: "target", views: size(goal[1], goal[2]) };
  const extra = /\b(for|with|had|add(ed)?|gave|give you|spend|spent)\b.*\b(more|extra)\b/.test(t) && money(t);
  if (extra && /^(what|how much|if)/.test(t)) { b.budget += extra; return { ask: "whatif", brief: b, note: ["changed the budget"] }; }
  if (/trend|cooling|growing|popular(?!ity| (among|with|creators?|names?|channels?|ones?|influencers?))|\bhot\b/.test(t)) return { ask: "trend", topic: topicsIn(t)[0] };
  if (what) { const r = understood(what[1], brief, order); return r.brief ? { ask: "whatif", brief: r.brief, note: r.note } : r.ask === "declined" ? r : { unclear: true }; }
  const no = refused(t, brief, order, ids, text.trim());
  if (no) return no;
  if (/^(ok(ay)?,? |yes,? |great,? |fine,? )?(i )?(approve|approved|(this |it |that )?(looks|sounds|is) (good|great|fine|perfect),?( go ahead| approve)?$|(looks|sounds) (good|great)|go ahead|go\b|ship it|let's do it)/.test(t)) return { approve: true };
  if (/why not (this|that|them|him|her|someone|the|creator|#|\d{4})\b|^why not\W*$|what about|why (isn't|is not|didn't|did not)/.test(t)) return ids.length ? { ask: "whynot", id: ids[0] } : { ask: "famous" };
  if (/^why\b.*\bnamed\b/.test(t)) return { ask: "names" };
  if (/^(why|explain|how come|tell me (more )?about|what do you know)/.test(t) && ids.length) return { ask: "why", id: ids[0], ...(/cost|expensive|pric|dear|so (much|high)|(pay|paid|money|fee)/.test(t) && { cost: true }) };
  if (/\bagents?\b|trend scout|auditor|influencer intel/.test(t)) return { ask: "agents" };
  if (/best value|value for money|strongest|best (pick|one|creator)/.test(t)) return { ask: "case" };
  if (/who gets (the )?most|biggest (payment|share)|most (budget|money)/.test(t) && order.length) return { ask: "why", id: order[0] };
  if (/(equal|same|evenly)/.test(t) && /(everyone|each|all|split|share|spread)/.test(t)) return { ask: "equal" };
  // "Nobody should get more than 1 lakh" caps what one creator is paid, not the budget.
  if (!ids.length && money(t) && /\bat most\b/.test(t) && ONE_CREATOR.test(typed)) { b.maxPay = money(t); return { brief: b, note: [`kept each creator to at most ₹${b.maxPay.toLocaleString("en-IN")}`] }; }
  // A bare figure too big to be a number of creators is rupees: per creator after pay wording, otherwise the budget.
  const figure = !ids.length && !money(t) && +(list(t).match(/\bat most (\d+)\b(?!\s*(?:%|percent|creators|people|names|influencers|views|viewers|followers?|subscribers?|subs|fans?|likes))/)?.[1] || 0);
  const rupeeCap = figure > MOST && figure;
  if (rupeeCap && (ONE_CREATOR.test(typed) || /\b(pay|paid|gets?|receives?|earns?|each|apiece)\b/.test(typed.replace(/\b(we|i)\b(?: \w+){0,3}? pay\b/, "")) /* "we can pay" is the whole budget */)) {
    b.maxPay = figure;
    return { brief: b, note: [`kept each creator to at most ₹${figure.toLocaleString("en-IN")}`] };
  }
  // "15 creators at ₹66,000 each": prices belong to the creators, so this is a ceiling on what any one of them gets.
  const each = !ids.length && /\b(each|apiece|(per|a|for every|for each) (creator|person|influencer))\b/.test(t) && !/views|per post/.test(t) && (money(t) || +(list(t).match(/\b\d{5,}\b/) || [0])[0]);
  if (each >= 10000 && each <= brief.budget * 0.3 && !/^(is|are|was|why|how|what)\b/.test(t) && /\b(change|adjust|set|pay|limit|cap|keep|reduce|lower|cut|shift|switch|move|consider|use|hire|make|need|want|give|go|try|at most|no more|max\w*|under|below)\b/.test(t)) {
    const n = t.match(/\b(\d{1,3}) (?:creators|people|influencers|names)/), down = /limit|cap\b|max|at most|reduce|lower|cut|no more|under|below/.test(t);
    if (n || down || !/increase|raise|bump|boost/.test(t)) {
      b.maxPay = each; notes.push(`kept each creator to at most ₹${each.toLocaleString("en-IN")}`);
      if (n) { b.maxCreators = Math.max(1, Math.min(MOST, +n[1])); notes.push(`allowed up to ${b.maxCreators} creators${+n[1] > MOST ? ", the most I can plan at once" : ""}`); }
      topicsIn(t.replace(/\bmoney\b/g, "")).forEach(x => { b.topics[x] = 1; notes.push(`favoured ${x}`); });
      return { brief: b, note: notes };
    }
  }
  if (/\bnamed\b|\bnames? (like|such)|numbers? instead of names?/.test(t)) return { ask: "names" };
  if (/^(please )?(change|switch|move|pivot)\b.*\b(product|promotion|campaign|launch)\b.*\b(to|from)\b/.test(t) && !/topic/.test(t) && !money(t)) return { ask: "newproduct" };
  if (/discount|coupon|promo code|referral/.test(t)) return { ask: "track" };
  if (/track record|\bproven\b/.test(t) && !/^(is|are|do|does|have|has|what|which|who)\b/.test(t)) { b.care = "safe"; return { brief: b, note: ["favoured steadier creators"] }; }
  if (/(timeline|schedule|calendar)\b.*\b(content|post(s|ing)?|creation|upload)|\bshorts\b/.test(t)) return { ask: "content" };
  if (!ids.length && /\b(cost|price|pay|paid)\b.*\bper view\b.*\b(each|every|per creator|by creator)/.test(t)) return { ask: "rate", each: true };
  if (!ids.length && !money(t) && /\b(adjust|change|set|alter)\b.*\bpayments?\b.*\b(per|each) creator/.test(t)) return { ask: "prices" };
  if (!ids.length && /\b(avoid|no|drop|remove|skip|exclude)\b.*\btopic\b/.test(t) && !topicsIn(t).length) return { ask: "topics" };
  if (/\b(raise|increase|boost|get|set|bump|double)\b.*\bviews\b/.test(t) && !/payment|\bpay\b|\bfee\b/.test(t) && (ids.length || /\b(each|every|per) (post|video|creator)/.test(t))) return { ask: "fixedviews", id: ids[0] };
  if (ids.length && !/\b(without|drop|remove)\b/.test(t) && /\b(cut|reduce|lower|trim)\b.*\b(budget|money|payment|pay|cost|spend|fee)|\b(pay|spend|give)\b.*\b(less|at most)\b/.test(t)) return { ask: "pay", id: ids[0] };
  if (!ids.length && /(raise|increase|higher|bump|lower|reduce|cut)\b.{0,12}\b(payments?|pay|fees?)\b/.test(t) && !money(t) && !/%|percent/.test(t)) return { ask: "prices" };
  if (!ids.length && /(payment|cost|price|budget|total|spend)\b.*\b(seems?|looks?|is|feels?) (a bit |too |very |quite )?(high|much|steep)/.test(t)) return { ask: "expensive" };
  if (!ids.length) {
    const top = t.match(/\b(?:only|just|limit|stick|keep|focus)\b.*\btop (\d{1,2}|two|three|four|five|six|seven|eight)\b/);
    if (top) { b.maxCreators = +top[1] || NUM[top[1]]; return { brief: b, note: [`limited the plan to ${b.maxCreators} creators`] }; }
    if (/(reduce|cut|lower) (the )?number of (creators|people|influencers)\b(?! (?:down )?to \d)/.test(t)) { b.maxCreators = Math.max(1, Math.ceil(b.maxCreators / 2)); b.maxShare = Math.max(b.maxShare, 0.4); return { brief: b, note: [`limited the plan to ${b.maxCreators} creators`] }; }
    const up = t.match(/\b(?:increase|raise|grow|bring|take)\b.*\bcreators?(?: count)? (?:up )?to (\d{1,3})\b/);
    if (up) { b.maxCreators = Math.min(MOST, +up[1]); b.maxShare = 0.15; return { brief: b, note: [`allowed up to ${b.maxCreators} creators${+up[1] > MOST ? ", the most I can plan at once" : ""}`] }; }
    if (/(no|remove|lift|drop) (the )?(cap|limit|ceiling)\b/.test(t)) { b.maxPay = null; b.maxShare = 0.45; return { brief: b, note: ["lifted the ceiling on each creator"] }; }
    if (/\b(change|switch|set|move)\b.*\btopics? to\b/.test(t) && !topicsIn(t.split(/topics? to/)[1]).length) return { ask: "content" };
    const lift = /\bviews?\b|reach/.test(t) && t.match(/(increase|raise|grow|boost|more|lift)\b.*?(\d+) ?(%|percent)/);
    if (lift) return { ask: "target", lift: 1 + lift[2] / 100 };
    const spare = /contingency|reserve|buffer|set aside|keep aside/.test(t) && t.match(/(\d+) ?(%|percent)/);
    if (spare) { b.budget = Math.round(b.budget * (1 - spare[1] / 100)); return { ask: "whatif", brief: b, note: [`held ${spare[1]}% of the budget in reserve`] }; }
    if (/(adjust|change|raise|increase|match|lower)\b.*\b(payment|pay|payout)s?\b.*\b(expected|likely) views/.test(t)) return { ask: "prices" };
    if (/instagram|insta\b|tiktok|facebook|linkedin|twitter|reels|(other|different|more) platforms?/.test(t)) return { ask: "platform" };
    if (/(pay|payment|paid|fee).*per view/.test(t)) return { ask: "deal" };
    if (/(seems|looks|is|too|bit) (too )?low\b/.test(t) && all && Math.abs(all / brief.budget - 1) < 0.05 || /^why (not|don't we) .*(higher|bigger|larger) budget|^(increase|raise) (the |our |my )?budget (for|to (get|reach))/.test(t)) { b.budget = Math.round(b.budget * 1.5); return { ask: "whatif", brief: b, note: ["raised the budget by half"] }; }
    if (/\b(younger|older)\b/.test(t)) return { ask: "unknown" };
    if (/\btopics?\b/.test(t) && !topicsIn(t).length && /generic|varied|variety|practical|tips|include|specific/.test(t)) return { ask: "content" };
    if (/how many views (do|will|can|should|are|would|is)|(total|expected|average|overall) (views?|reach|view count)|^how many views/.test(t)) return { ask: "total" };
    if (/(breakdown|split|list) (of|by) (the )?views?|views? (for|per|by|from) (each|every|creator)|each creator'?s views/.test(t)) return { ask: "viewsplit" };
    if (/\b(each|per post|per creator|apiece)\b/.test(t) && /\d{4,}|\d,\d{3}/.test(t)) return { ask: /views/.test(t) ? "viewsplit" : "prices" };
    if (/(budget|money|payment) (split|breakdown|divided)|breakdown|(cost|price|fee|payment) (of|for) (each|every)|each (post|creator|one|video) (cost|charge|get)|how much (does|will|would) (this|it|everything)( all)? cost/.test(t)) return { ask: "split" };
    if (!/^(change|use|pick|switch|replace|get|choose)\b/.test(t) && /engagement|likes and comments|comment rate|watch time|retention/.test(t)) return { ask: "engagement" };
    if (/\b(track|tracking|measure|measuring|monitor|kpis?)\b/.test(t)) return { ask: "track" };
    if (!money(t) && /\b(pay|payment|fee|bonus)\b.*(perform|results|deliver|milestone|if views)|refund|money back|contract|negotiat|bargain/.test(t)) return { ask: "deal" };
    if (/^(are|is) .*\b(indian|from india|in india)\b/.test(t)) return { ask: "indian" };
    if (/popular (among|with)|(students?|customers|buyers) (watch|follow)|(followers|viewers|audience)\b.*\b(students?|target)|target (audience|demographic)/.test(t) && !/^(only|just|more|focus|make|change|use)\b/.test(t)) return { ask: "audience" };
  }
  if (/^(why|how come)\b/.test(t) && topicsIn(t.replace(/\bmoney\b/, "")).length) return { ask: "topic", topic: topicsIn(t.replace(/\bmoney\b/, ""))[0] };
  if (/range|so wide|uncertain|spread out/.test(t) && /^(why|what)/.test(t)) return { ask: "range" };
  if (/per rupee|cost per|per view|cpv|cpm/.test(t)) return { ask: "rate" };
  if (/how long|by when|what date|timeline/.test(t)) return { ask: "when" };
  if (/^is\b.*\benough/.test(t)) return { ask: "sure" };
  if (/^(why|what).*\b(chosen|choosing|selected|selecting|picked)\b/.test(t) || /how (did|do) you (choose|pick|decide|work|get|come)|what is this based on|where does this come from|your (method|logic|reasoning)/.test(t)) return { ask: "how" };
  if (/summar|for my (boss|manager|cmo|ceo|team|client)|one line|in short|tl;?dr/.test(t)) return { ask: "summary" };
  if (/who else|anyone else|other (creators|options|names)|next (best|in line)|alternatives?|backups?/.test(t) && !ids.length) return { ask: "next" };
  if (/(second|another|different|other) (option|plan|version)|plan b\b/.test(t)) { b.care = b.care === "safe" ? "balanced" : "safe"; return { ask: "whatif", brief: b, note: [b.care === "safe" ? "favoured steadier creators" : "went back to the best expected views"] }; }
  if (AIMS.test(t) && !/more budget/.test(t) && !money(t)) return { ask: "sales" };
  if (/what should (they|the creators?|he|she) (post|make|say)|content idea|script|brief them|when should (they|we)|best time|which day/.test(t)) return { ask: "content" };
  if (ids.length && /(more|extra|another|two|2) (posts?|videos?|money|budget)|(spend|pay|give) more/.test(t)) return { ask: "moreon", id: ids[0] };
  if (/riskiest|biggest risk|most risky|which .*(risk|worr)|who .*(risk|worr)/.test(t)) return { ask: "riskiest" };
  if (/(unspent|left ?over|not spend|didn't you spend|held back|holding back)/.test(t)) return { ask: "unspent" };
  if (/who are they|who is .*(really|actually)|real name|their names?|contact|which channel/.test(t)) return { ask: "names" };
  if (/(where|how) (did|do) (you|this|the).*(price|cost)|are (these|the) prices|real prices/.test(t)) return { ask: "prices" };
  if (/most.followed|biggest names|celebrit/.test(t) && !/^(only|use|pick|add)/.test(t)) return { ask: "followed" };
  if (/what did you assume|assum(e|ptions)|understood/.test(t)) return { ask: "assumptions" };
  if (/^(no,? |please )?(undo|go back|revert|previous version)/.test(t)) return { ask: "undo" };
  if (/^(ok(ay)?|thanks?( you)?|great|nice|cool|fine|got it)[.! ]*$/.test(t)) return { ask: "thanks" };
  if (!ids.length && /too expensive|too much money|costs? too much|cheaper/.test(t) && !money(text)) return { ask: "expensive" };
  if (!ids.length && !money(t) && /\bshould (i|we) (just )?(wait|hold (off|back)|do (this|it)|go ahead|go for it|approve)\b|^(so |and |but )?is (this|it|that) (really )?(a )?(good|bad|smart|wise|sensible) (idea|plan|deal|move)\b|\bor wait\b|\bworth it\b|\bshould i (do|approve|go)\b/.test(t)) return { ask: "wait" };
  if (/^why (these|them|this plan)|worth it|should i (do|approve|go)|good (plan|deal)|not convinced|convince me|don't believe|why should i/.test(t)) return { ask: "case" };
  if (/(women|woman|female|male|men|girls?|boys?) (creators?|influencers?)|how old|age (group|and)|gender|demographic|^(only|just|more|no|fewer) (women|men|girls|boys|females?|males?)\b/.test(t)) return { ask: "unknown" };
  if (/^(start (again|over|afresh)|restart|new (goal|plan|campaign))/.test(t)) return { ask: "restart" };
  if (/\b(fake|bots?|fraud|genuine|suspicious)\b/.test(t) && !ids.length) return { ask: "fake" };
  if (/^(will|would|does|is) (this|it) (work|enough)|is this enough/.test(t)) return { ask: "sure" };
  if (/^why (only|just)|why (so (few|many)) creators/.test(t)) return { ask: "assumptions" };
  if (/wrong|risk|how (sure|reliable|accurate)|confiden|worst case|can i trust (this|you)/.test(t) && !/less|safer|lower|reduce|cut|minimi|take more|avoid/.test(t)) return { ask: "sure" };
  if (ids.length && /should (focus|include|mention|say|show|talk|be about)|(change|switch) .*\btopic\b|\b(content|script)\b/.test(t)) return { ask: "content" };
  if (ids.length && /audience|viewers|followers are/.test(t) && !/remove|drop|replace/.test(t)) return { ask: "audience" };
  if (ids.length && /(adjust|change|increase|raise|lower|reduce|match|too)\b.*\b(payment|price|fee|payout|rate)|\b(payment|price|fee|payout|rate)\b.*\b(high|low|lower|higher)/.test(t)) return { ask: "prices" };
  const swap = ids.length === 2 && (/\b(swap|replace|switch|change|trade)\b.*\b(with|for|to|by)\b/.test(t) ? ids : /\binstead of\b/.test(t) ? (/^instead of/.test(t) ? ids : [ids[1], ids[0]]) : null);
  if (swap) {
    b.without = [...b.without.filter(i => i !== swap[1]), swap[0]]; b.must = [...b.must.filter(i => i !== swap[0] && i !== swap[1]), swap[1]];
    return { brief: b, note: [`replaced Creator ${swap[0]} with Creator ${swap[1]}`] };
  }
  if (ids.length) {
    if (/remove|drop|without|exclude|don't (want|like|trust|think)|do not (want|like|trust)|not creator|replace|swap|lose|(change|switch) creator .*(to|for) (a|an|another|someone)\b|get rid|take (out|off)|skip|hate|bad (fit|feeling)|looks? fake|\bnot (sure|happy|convinced)/.test(t)) {
      ids.forEach(i => { if (!b.without.includes(i)) b.without.push(i); });
      b.must = b.must.filter(i => !ids.includes(i)); notes.push(`left out Creator ${ids.join(", ")}`);
      const wanted = /\b(replace|swap|change|switch)\b.*\b(with|for|to)\b/.test(t) ? topicsIn(t.split(/\b(?:with|for|to)\b/).slice(1).join(" ")) : [];
      if (wanted.length) { wanted.forEach(k => { b.topics[k] = 1; b.avoid = b.avoid.filter(x => x !== k); }); notes.push(`favoured ${wanted.join(" and ")}`); }
    } else if (/add|include|keep|want|use|back|insist|must|make sure|ensure/.test(t)) {
      ids.forEach(i => { if (!b.must.includes(i)) b.must.push(i); });
      b.without = b.without.filter(i => !ids.includes(i)); notes.push(`made sure Creator ${ids.join(", ")} is in`);
    }
    // An instruction I can't place is not a question about the creator.
    if (!notes.length && /^(please )?(switch|change|make|have|get|let|ask|tell|give|move|focus)\b/.test(t)) return /\b(focus|post|topic|video|content|tips|cover|promote|talk|film|show)/.test(t) ? { ask: "content" } : { unclear: true };
    return notes.length ? { brief: b, note: notes } : { ask: "why", id: ids[0] };
  }
  const crowd = amounts(list(t));
  if (crowd && /follower|subscriber|subs|fan/.test(crowd[0])) {
    const n = size(crowd[1], crowd[2]), flip = /leave out|drop|avoid|without|exclude|remove|no creators|nobody|no[ -]?one|\bnone\b/.test(t), under = flip !== /under|below|less than|fewer than|at most|up to|max|smaller/.test(t);
    if (under) { b.maxFollowers = n; b.minFollowers = null; } else { b.minFollowers = n; b.maxFollowers = null; }
    return { brief: b, note: [`kept to creators with ${under ? "up to" : "at least"} ${crowd[0].replace(/\s+(followers?|subscribers?|subs|fans?)$/, "")} followers`] };
  }
  const part = /\bhal(f|ve)\b/.test(t) ? 0.5 : /\bdouble\b|\btwice\b/.test(t) ? 2 : /\btriple\b/.test(t) ? 3 : /\bquarter\b/.test(t) ? 0.25 : null;
  if (part && !money(text)) return { brief: { ...b, budget: Math.round(b.budget * part) }, note: ["changed the budget"] };
  // "5 lakh, not more" states the budget; it adds nothing.
  if (/\b(extra|more|additional|on top)\b/.test(t.replace(/\b(not|no|nothing) more\b/g, "")) && money(text) && !/^(cut|reduce)|\bto (rs\.?|₹)?\s*\d/.test(t)) return { brief: { ...b, budget: b.budget + money(text) }, note: ["added to the budget"] };
  const amount = money(text) || rupeeCap || null, by = t.match(/(cut|reduce|increase|raise|lower)\b.*\bby\b|\b(add) (?:another|an extra|more|in)?\b/);
  const pct = t.match(/(\d+)\s*(%|percent)/);
  const more = t.match(/(\d+)\s*(?:%|percent) (more|extra|less|fewer)/);
  if (more) { b.budget = Math.round(b.budget * (1 + (/more|extra/.test(more[2]) ? 1 : -1) * more[1] / 100)); notes.push("changed the budget"); }
  else if (by && (pct || amount)) {
    const sign = /increase|raise|add/.test(by[1] || by[2]) ? 1 : -1;
    b.budget = Math.round(pct ? b.budget * (1 + sign * pct[1] / 100) : b.budget + sign * amount);
    notes.push("changed the budget");
  } else if (amount && /\b(cut|reduce|lower|trim|save)\b/.test(t) && !/\bto\b/.test(t)) { b.budget = Math.max(0, b.budget - amount); notes.push("cut the budget"); }
  else if (amount && /\bat most\b/.test(t)) { b.budget = Math.min(amount, b.budget); notes.push(`kept the budget to at most ₹${b.budget.toLocaleString("en-IN")}`); }
  else if (amount) { notes.push(amount === b.budget ? "kept the budget as it is" : "changed the budget"); b.budget = amount; }
  const few = t.match(/(?:only|at most|max(?:imum)?|up to|no more than|just)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)(?!\d|\s*(?:likes|fans?|followers?|subscribers?|subs|views?)\b)\s*(?:creators?|people|names)?/)
    || t.match(/^(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten) (?:creators?|people|names) ?(?:max|only|at most|please|is enough)?/)
    || t.match(/\b(?:to|why not|how about|have|with|want|need|get|use|using|for)\s+(\d{1,2})\s+(?:creators|people|names|influencers)/) || t.match(/\b(?:creators|people|names) to (\d{1,2})\b/)
    || t.match(/^(?:make it|use|pick|give me|i want|keep)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s*(?:%|percent|lakh|l\b|k\b|cr\b|crore))/);
  const bare = t.match(/(?:down|up|cut it|raise it|reduce it|bring it|make it) to (\d{1,2}(?:\.\d)?)$/);
  if (bare && !amount) { b.budget = +bare[1] * 1e5; notes.push(`changed the budget to ${bare[1]} lakh`); }
  if (few && !amount && !rupeeCap) { b.maxCreators = Math.max(1, Math.min(MOST, +few[1] || NUM[few[1]])); notes.push(`limited the plan to ${b.maxCreators} creators`); }
  else if (/fewer (creators|people)|(reduce|cut|lower) (the )?number of creators|too many (creators|people|names)|too many$/.test(t)) { b.maxCreators = Math.max(1, Math.ceil(b.maxCreators / 2)); b.maxShare = Math.max(b.maxShare, 0.4); notes.push(`limited the plan to ${b.maxCreators} creators`); }
  else if (/more creators|spread|too few|(less|lower|smaller).*\b(per|each) creator|(per|each) creator\b.*(less|lower|smaller)/.test(t)) { b.maxCreators = 15; b.maxShare = 0.15; notes.push("spread the money over more creators"); }
  if (/\b(cut|reduce|lower|trim|increase|raise)\b.{0,12}\bbudget\b/.test(t) && !amount && !pct && !few && !bare && !topicsIn(t).length) return { ask: "howmuch" };
  if (/safer|less risk|(lower|reduce|cut|minimi[sz]e|avoid) (the )?risk|more (certain|reliable)|play it safe|too risky/.test(t)) { b.care = "safe"; notes.push("favoured steadier creators"); }
  if (/bolder|take more risk|bigger bets/.test(t)) { b.care = "balanced"; b.maxShare = 0.45; notes.push("allowed bigger bets"); }
  const tiny = /(too many|no|not|never|don't|avoid|without|fewer|less|drop|remove)\b[^,.;!?]*?\b(small|micro|tiny|unknown)/.test(t);
  const small = !tiny && /small(er)? creators|(niche|newer|new|upcoming) (creators|influencers)|micro|rising|unknown|less famous/.test(t);
  if (tiny) { b.minFollowers = 200000; b.maxFollowers = null; notes.push("kept to creators with at least 2 lakh followers"); }
  else if (small) { b.maxFollowers = 200000; b.minFollowers = null; notes.push("kept to creators with up to 2 lakh followers"); }
  if (/any size/.test(t)) { b.maxFollowers = b.minFollowers = null; notes.push("allowed creators of any size"); }
  if (/big(ger)? (names?|creators)|only famous|(?<!less )famous (creators|names|influencers|ones)|well.known|larger creators|(more|most|only|really) popular (creators|names|influencers|ones)/.test(t)) {
    if (/\b(too many|no|not(?! (only|just))|never|don't|avoid|without|fewer|less|drop|remove|skip|stop)\b[^,.;!?]*?\b(big|larger|famous|well.known|popular)/.test(t)) {
      // "No famous ones, unknown creators please" keeps the tighter limit just set.
      if (!small) { b.maxFollowers = 1000000; b.minFollowers = null; notes.push("kept to creators with up to 10 lakh followers"); }
    }
    else { b.minFollowers = 1000000; b.maxFollowers = null; notes.push("kept to creators with at least 10 lakh followers"); }
  }
  if (/spend (it )?all|whole budget|use (all|everything)|full budget/.test(t)) { b.maxPerView = 1000; notes.push("stopped holding money back"); }
  const langs = /^(who|what|which|how|is|are|does|do|did|when|where|why)\b/.test(t) ? [] : langsIn(t);
  if (langs.length && (/\b(no|not|avoid|without|except|drop|remove|don't)\b/.test(t) || NEGATED.test(t))) {
    const out = [...langs, ...(langs.includes("hindi") ? ["indian-latin"] : [])];
    b.languages = (b.languages.length ? b.languages : [...LANGS.filter(l => l !== "english"), "indian-latin"]).filter(l => !out.includes(l));
    notes.push(`left out ${langs.map(l => l[0].toUpperCase() + l.slice(1)).join(" and ")} creators`);
  } else if (langs.length && !notes.length && /^(please )?(include|add|also)\b|\b(too|as well|also)$/.test(t) && !/\bonly\b/.test(t) && !b.languages.length) {
    return { ask: "languages", names: langs };
  } else if (langs.length) {
    if (/^(please )?(include|add|also)\b|\b(too|as well|also)$/.test(t) && !/\bonly\b/.test(t)) langs.unshift(...b.languages.filter(l => l !== "indian-latin" && !langs.includes(l)));
    b.languages = [...langs, ...(langs.includes("hindi") ? ["indian-latin"] : [])];
    notes.push(`kept to ${langs.map(l => l[0].toUpperCase() + l.slice(1)).join(" and ")} creators`);
  } else if (/any language|all languages/.test(t)) { b.languages = []; notes.push("allowed any language"); }
  // A question must never change the plan by accident, and "money" in a reply means the budget.
  const topics = topicsIn(t.replace(/\bmoney\b(?! (creators|topics|channels))/g, ""));
  if (/^(who|what|which|how|is|are|does|do|did|when|where|why|will)\b/.test(t) && !notes.length) return { unclear: true };
  if (topics.length) {
    if (/\b(no|not|nobody|none|avoid|without|less|drop|remove|don't|stop|rid)\b/.test(t) || NEGATED.test(t)) {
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
