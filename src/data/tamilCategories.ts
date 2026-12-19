export interface TamilCategory {
  id: string;
  tamilName: string;
  englishName: string;
  accentFrom: string;
  accentTo: string;
  descriptionTa: string;
  descriptionEn: string;
}

/**
 * The 12 official categories for Tamil Digital Library (தமிழ் டிஜிட்டல் நூலகம்).
 */
export const TAMIL_CATEGORIES: TamilCategory[] = [
  {
    id: "tamil-literature",
    tamilName: "தமிழ் இலக்கியம்",
    englishName: "Tamil Literature",
    accentFrom: "#6366f1",
    accentTo: "#8b5cf6",
    descriptionTa: "ஐம்பெருங்காப்பியங்கள், பதினெண்கீழ்க்கணக்கு மற்றும் செவ்வியல் இலக்கியங்கள்",
    descriptionEn: "Great epics, didactic classics, and timeless Tamil literature",
  },
  {
    id: "sangam-literature",
    tamilName: "சங்க இலக்கியம்",
    englishName: "Sangam Literature",
    accentFrom: "#3b82f6",
    accentTo: "#6366f1",
    descriptionTa: "எட்டுத்தொகை மற்றும் பத்துப்பாட்டுப் பாடல்கள்",
    descriptionEn: "Classical Ettuthokai and Pattuppattu anthologies",
  },
  {
    id: "history",
    tamilName: "வரலாற்றுப் புத்தகங்கள்",
    englishName: "Historical Books",
    accentFrom: "#0ea5e9",
    accentTo: "#6366f1",
    descriptionTa: "தமிழர் வரலாறு, பேரரசுகள் மற்றும் வரலாற்றுப் புதினங்கள்",
    descriptionEn: "Tamil history, ancient kingdoms, and historical chronicles",
  },
  {
    id: "tamil-novels",
    tamilName: "தமிழ் நாவல்கள்",
    englishName: "Tamil Novels",
    accentFrom: "#8b5cf6",
    accentTo: "#a855f7",
    descriptionTa: "பொது உரிமம் மற்றும் அங்கீகரிக்கப்பட்ட தமிழ் புதினங்கள்",
    descriptionEn: "Public-domain and authorized Tamil novels",
  },
  {
    id: "short-stories",
    tamilName: "சிறுகதைகள்",
    englishName: "Short Stories",
    accentFrom: "#ec4899",
    accentTo: "#8b5cf6",
    descriptionTa: "புகழ்பெற்ற தமிழ் எழுத்தாளர்களின் சிறுகதைத் தொகுப்புகள்",
    descriptionEn: "Short story collections from acclaimed Tamil authors",
  },
  {
    id: "poetry",
    tamilName: "கவிதைகள்",
    englishName: "Poetry",
    accentFrom: "#a855f7",
    accentTo: "#3b82f6",
    descriptionTa: "மரபு, புரட்சி மற்றும் நவீன தமிழ்க் கவிதைகள்",
    descriptionEn: "Classical, revolutionary, and modern Tamil poetry",
  },
  {
    id: "children",
    tamilName: "குழந்தைகள் புத்தகங்கள்",
    englishName: "Children's Books",
    accentFrom: "#06b6d4",
    accentTo: "#3b82f6",
    descriptionTa: "குழந்தைகளுக்கான நீதிநூல்கள் மற்றும் அறிவுக் கதைகள்",
    descriptionEn: "Moral verses and engaging tales for young readers",
  },
  {
    id: "science",
    tamilName: "அறிவியல் புத்தகங்கள்",
    englishName: "Science Books",
    accentFrom: "#10b981",
    accentTo: "#0ea5e9",
    descriptionTa: "அறிவியல், மொழியியல் மற்றும் தொழில்நுட்ப ஆய்வு நூல்கள்",
    descriptionEn: "Science, linguistics, and technical research editions",
  },
  {
    id: "biography",
    tamilName: "சுயசரிதைகள்",
    englishName: "Biographies",
    accentFrom: "#f59e0b",
    accentTo: "#8b5cf6",
    descriptionTa: "தமிழ் அறிஞர்கள் மற்றும் முன்னோடிகளின் வாழ்க்கை வரலாறுகள்",
    descriptionEn: "Autobiographies and biographies of Tamil pioneers",
  },
  {
    id: "spiritual",
    tamilName: "ஆன்மீகப் புத்தகங்கள்",
    englishName: "Spiritual Books",
    accentFrom: "#7c3aed",
    accentTo: "#4f46e5",
    descriptionTa: "திருமுறை, பக்தி இலக்கியங்கள் மற்றும் மெய்யியல் நூல்கள்",
    descriptionEn: "Devotional hymns, Thirumurai, and spiritual classics",
  },
  {
    id: "education",
    tamilName: "கல்விப் புத்தகங்கள்",
    englishName: "Educational Books",
    accentFrom: "#2563eb",
    accentTo: "#7c3aed",
    descriptionTa: "இலக்கணம், நீதிநூல்கள் மற்றும் கல்வி வழிகாட்டி படைப்புகள்",
    descriptionEn: "Grammar, ethics, and educational reference texts",
  },
  {
    id: "general-knowledge",
    tamilName: "பொது அறிவு",
    englishName: "General Knowledge",
    accentFrom: "#14b8a6",
    accentTo: "#3b82f6",
    descriptionTa: "பழமொழிகள், அரசு இதழ்கள் மற்றும் பொது அறிவுத் தொகுப்புகள்",
    descriptionEn: "Proverbs, public bulletins, and general knowledge works",
  },
];

export const TAMIL_CATEGORY_MAP = new Map(
  TAMIL_CATEGORIES.map((category) => [category.id, category])
);

export function getCategoryLabel(categoryIdOrName: string | undefined, lang: "ta" | "en" = "ta"): string {
  if (!categoryIdOrName) {
    return lang === "ta" ? "தமிழ் இலக்கியம்" : "Tamil Literature";
  }
  const direct = TAMIL_CATEGORY_MAP.get(categoryIdOrName);
  if (direct) return lang === "ta" ? direct.tamilName : direct.englishName;

  const lower = categoryIdOrName.trim().toLowerCase();
  const byName = TAMIL_CATEGORIES.find(
    (c) =>
      c.tamilName === categoryIdOrName.trim() ||
      c.englishName.toLowerCase() === lower ||
      c.id === lower
  );
  if (byName) return lang === "ta" ? byName.tamilName : byName.englishName;

  // Map legacy contentTypes gracefully
  const legacyMap: Record<string, string> = {
    book: "tamil-literature",
    novel: "tamil-novels",
    short_story: "short-stories",
    poetry: "poetry",
    history: "history",
    children: "children",
    article: "general-knowledge",
    politics: "history",
    current_affairs: "general-knowledge",
    adventure: "tamil-novels",
    epic: "tamil-literature",
    philosophy: "spiritual",
  };
  const mappedId = legacyMap[lower];
  if (mappedId) {
    const mapped = TAMIL_CATEGORY_MAP.get(mappedId);
    if (mapped) return lang === "ta" ? mapped.tamilName : mapped.englishName;
  }

  return categoryIdOrName;
}

export function normalizeCategoryId(categoryIdOrName: string | undefined): string {
  if (!categoryIdOrName) return "tamil-literature";
  const trimmed = categoryIdOrName.trim();
  if (TAMIL_CATEGORY_MAP.has(trimmed)) return trimmed;

  const lower = trimmed.toLowerCase();
  const matched = TAMIL_CATEGORIES.find(
    (c) =>
      c.id === lower ||
      c.tamilName === trimmed ||
      c.englishName.toLowerCase() === lower
  );
  if (matched) return matched.id;

  const legacyMap: Record<string, string> = {
    book: "tamil-literature",
    novel: "tamil-novels",
    short_story: "short-stories",
    poetry: "poetry",
    history: "history",
    children: "children",
    article: "general-knowledge",
    politics: "history",
    current_affairs: "general-knowledge",
    adventure: "tamil-novels",
    epic: "tamil-literature",
    philosophy: "spiritual",
  };
  return legacyMap[lower] || "tamil-literature";
}
