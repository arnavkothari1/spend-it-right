"""Topic and language tags from titles and YouTube category. Simple on purpose."""
import re

KEYWORDS = {
    "beauty": r"makeup|skin ?care|sunscreen|serum|beauty|lipstick|foundation|hair ?(style|care|cut|fall|color)?\b|nails?\b|glow|acne|perfume|grwm|mehndi",
    "fashion": r"fashion|outfit|dress|saree|sari\b|lehenga|kurti|style tips|try.?on|haul|clothes|clothing|jewel|sneaker",
    "fitness": r"workout|gym\b|fitness|yoga|weight loss|fat loss|muscle|exercise|abs\b|protein|running|cardio|pilates",
    "health": r"health|doctor|diet|nutrition|vitamin|sleep|anxiety|mental|diabetes|medic",
    "food": r"recipe|cook|food|kitchen|baking|bake|cake|chicken|biryani|street food|eating|mukbang|restaurant|breakfast|dinner",
    "travel": r"travel|trip|tour\b|hotel|flight|beach|island|vacation|backpack|train journey|camping|van ?life",
    "study": r"exam|study|student|college|school|class ?\d|jee|neet|upsc|ssc|math|physics|chemistry|english|learn|lecture|tutorial|course",
    "money": r"money|invest|stock|crypto|bitcoin|business|income|salary|finance|trading|earn|rich|economy|real estate",
    "tech": r"iphone|android|samsung|laptop|\bpc\b|gadget|\bai\b|chatgpt|app\b|software|coding|python|unboxing|smartphone|camera",
    "gaming": r"minecraft|roblox|fortnite|gta|free ?fire|bgmi|pubg|valorant|gameplay|gaming|\bgame\b|playthrough|call of duty|fifa",
    "home": r"\bdiy\b|home|decor|garden|clean|organi[sz]|furniture|renovat|craft|sewing|crochet",
    "comedy": r"funny|comedy|prank|meme|joke|stand.?up|roast",
    "family": r"kids?\b|baby|toddler|toys?\b|family|mom\b|parent|nursery|cartoon",
    "music": r"song|official (music )?video|lyrics?|lyrical|remix|album|\bcover\b|karaoke|concert",
    "sports": r"cricket|football|soccer|nba|nfl|ipl\b|match|highlights|ufc|wwe|goal|tennis",
    "motivation": r"motivat|mindset|success|discipline|habit|self.?improvement|confidence",
}
FROM_CATEGORY = {"Music": "music", "Sports": "sports", "Gaming": "gaming", "Science & Technology": "tech",
                 "Comedy": "comedy", "Travel & Events": "travel", "Autos & Vehicles": "autos",
                 "Pets & Animals": "pets", "Education": "study", "Film & Animation": "film",
                 "News & Politics": "news", "People & Blogs": "vlogs"}
_RX = {k: re.compile(v, re.I) for k, v in KEYWORDS.items()}
SCRIPTS = {"hindi": "\u0900-\u097F", "bengali": "\u0980-\u09FF", "punjabi": "\u0A00-\u0A7F",
           "gujarati": "\u0A80-\u0AFF", "tamil": "\u0B80-\u0BFF", "telugu": "\u0C00-\u0C7F",
           "kannada": "\u0C80-\u0CFF", "malayalam": "\u0D00-\u0D7F"}
_SC = {k: re.compile(f"[{v}]") for k, v in SCRIPTS.items()}
_HINGLISH = re.compile(r"\b(hai|kaise|kya|aur|ka|ki|ke|nahi|mein|apne|bhai|desi|india|indian|"
                       r"hindi|mumbai|delhi|rupees|diwali|bollywood|punjabi|tamil|telugu)\b", re.I)


def topics(title, category):
    t = [k for k, r in _RX.items() if r.search(title)]
    c = FROM_CATEGORY.get(category)
    if c and c not in t:
        t.append(c)
    return t


def language(titles):
    """Language tag for a creator, or 'other script' / 'latin'."""
    n = max(1, len(titles))
    for k, r in _SC.items():
        if sum(bool(r.search(t)) for t in titles) / n >= 0.3:
            return k
    if sum(bool(_HINGLISH.search(t)) for t in titles) / n >= 0.3:
        return "indian-latin"
    other = sum(sum(ord(c) > 0x24F and c.isalpha() for c in t) > 3 for t in titles) / n
    return "other script" if other >= 0.3 else "latin"
