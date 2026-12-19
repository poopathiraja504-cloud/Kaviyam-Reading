import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const coversDir = path.resolve(__dirname, "../public/covers");
fs.mkdirSync(coversDir, { recursive: true });

const covers = [
  {
    file: "thirukkural.svg",
    titleTa: "திருக்குறள்",
    subtitleEn: "THIRUKKURAL",
    authorTa: "திருவள்ளுவர்",
    badge: "பொது உரிமம் · 1330 குறட்பாக்கள்",
    era: "சங்க மருவிய காலம்",
    c1: "#1e1b4b",
    c2: "#312e81",
    c3: "#6366f1",
    accent: "#fbbf24",
    glyph: "அ",
  },
  {
    file: "aathichudi.svg",
    titleTa: "ஆத்திசூடி",
    subtitleEn: "AATHICHUDI",
    authorTa: "ஔவையார்",
    badge: "பொது உரிமம் · நீதிநூல்",
    era: "12-ஆம் நூற்றாண்டு",
    c1: "#0c4a6e",
    c2: "#1e3a8a",
    c3: "#38bdf8",
    accent: "#fde68a",
    glyph: "ஆ",
  },
  {
    file: "konrai_vendhan.svg",
    titleTa: "கொன்றை வேந்தன்",
    subtitleEn: "KONRAI VENDHAN",
    authorTa: "ஔவையார்",
    badge: "பொது உரிமம் · நீதிநூல்",
    era: "12-ஆம் நூற்றாண்டு",
    c1: "#172554",
    c2: "#3730a3",
    c3: "#06b6d4",
    accent: "#fcd34d",
    glyph: "கொ",
  },
  {
    file: "naladiyar.svg",
    titleTa: "நாலடியார்",
    subtitleEn: "NALADIYAR",
    authorTa: "சமண முனிவர்கள்",
    badge: "பதினெண்கீழ்க்கணக்கு",
    era: "சங்க மருவிய காலம்",
    c1: "#2e1065",
    c2: "#4c1d95",
    c3: "#8b5cf6",
    accent: "#f59e0b",
    glyph: "நா",
  },
  {
    file: "purananuru.svg",
    titleTa: "புறநானூறு",
    subtitleEn: "PURANANURU",
    authorTa: "சங்கப் புலவர்கள்",
    badge: "எட்டுத்தொகை · சங்க இலக்கியம்",
    era: "கி.மு. 200 – கி.பி. 250",
    c1: "#0f172a",
    c2: "#1d4ed8",
    c3: "#6366f1",
    accent: "#fbbf24",
    glyph: "பு",
  },
  {
    file: "akananuru.svg",
    titleTa: "அகநானூறு",
    subtitleEn: "AKANANURU",
    authorTa: "சங்கப் புலவர்கள்",
    badge: "எட்டுத்தொகை · சங்க இலக்கியம்",
    era: "கி.மு. 200 – கி.பி. 250",
    c1: "#1e1b4b",
    c2: "#6d28d9",
    c3: "#ec4899",
    accent: "#fde68a",
    glyph: "அக",
  },
  {
    file: "silappatikaram.svg",
    titleTa: "சிலப்பதிகாரம்",
    subtitleEn: "SILAPPATIKARAM",
    authorTa: "இளங்கோவடிகள்",
    badge: "ஐம்பெருங்காப்பியம்",
    era: "சங்க மருவிய காலம்",
    c1: "#311042",
    c2: "#4c1d95",
    c3: "#f59e0b",
    accent: "#fde047",
    glyph: "சி",
  },
  {
    file: "manimekalai.svg",
    titleTa: "மணிமேகலை",
    subtitleEn: "MANIMEKALAI",
    authorTa: "சீத்தலைச் சாத்தனார்",
    badge: "ஐம்பெருங்காப்பியம்",
    era: "கி.பி. 2–6 நூற்றாண்டு",
    c1: "#0f172a",
    c2: "#3b0764",
    c3: "#38bdf8",
    accent: "#fbbf24",
    glyph: "ம",
  },
  {
    file: "pazhamozhi_nanuru.svg",
    titleTa: "பழமொழி நானூறு",
    subtitleEn: "PAZHAMOZHI NANURU",
    authorTa: "முன்றுறை அரையனார்",
    badge: "பதினெண்கீழ்க்கணக்கு",
    era: "சங்க மருவிய காலம்",
    c1: "#042f2e",
    c2: "#0f766e",
    c3: "#3b82f6",
    accent: "#fde68a",
    glyph: "ப",
  },
  {
    file: "thiruvacakam.svg",
    titleTa: "திருவாசகம்",
    subtitleEn: "THIRUVACAKAM",
    authorTa: "மாணிக்கவாசகர்",
    badge: "எட்டாம் திருமுறை · பக்தி",
    era: "9-ஆம் நூற்றாண்டு",
    c1: "#1e1b4b",
    c2: "#581c87",
    c3: "#a855f7",
    accent: "#fbbf24",
    glyph: "தி",
  },
  {
    file: "ponniyin_selvan.svg",
    titleTa: "பொன்னியின் செல்வன்",
    subtitleEn: "PONNIYIN SELVAN",
    authorTa: "கல்கி கிருஷ்ணமூர்த்தி",
    badge: "வரலாற்றுப் புதினம் · PD (India)",
    era: "1950–1954",
    c1: "#0f172a",
    c2: "#1e3a8a",
    c3: "#7c3aed",
    accent: "#fbbf24",
    glyph: "பொ",
  },
  {
    file: "sivagamiyin_sabatham.svg",
    titleTa: "சிவகாமியின் சபதம்",
    subtitleEn: "SIVAGAMIYIN SABATHAM",
    authorTa: "கல்கி கிருஷ்ணமூர்த்தி",
    badge: "பல்லவர் வரலாறு · PD (India)",
    era: "1944–1946",
    c1: "#1e1b4b",
    c2: "#312e81",
    c3: "#0ea5e9",
    accent: "#f59e0b",
    glyph: "சி",
  },
  {
    file: "bharathiyar_kavithaigal.svg",
    titleTa: "பாரதியார் கவிதைகள்",
    subtitleEn: "BHARATHIYAR POEMS",
    authorTa: "சுப்பிரமணிய பாரதியார்",
    badge: "நாட்டுடைமை · பொது உரிமம்",
    era: "1882–1921",
    c1: "#172554",
    c2: "#4f46e5",
    c3: "#c084fc",
    accent: "#fde047",
    glyph: "பா",
  },
  {
    file: "pudhumaipithan_stories.svg",
    titleTa: "புதுமைப்பித்தன் கதைகள்",
    subtitleEn: "PUDHUMAIPITHAN STORIES",
    authorTa: "புதுமைப்பித்தன்",
    badge: "நாட்டுடைமை (2002) · சிறுகதை",
    era: "1906–1948",
    c1: "#1e1b4b",
    c2: "#701a75",
    c3: "#3b82f6",
    accent: "#fcd34d",
    glyph: "பு",
  },
  {
    file: "moodurai.svg",
    titleTa: "மூதுரை",
    subtitleEn: "MOODURAI",
    authorTa: "ஔவையார்",
    badge: "பொது உரிமம் · கல்வி",
    era: "12-ஆம் நூற்றாண்டு",
    c1: "#0f172a",
    c2: "#1d4ed8",
    c3: "#7c3aed",
    accent: "#fde68a",
    glyph: "மூ",
  },
  {
    file: "en_charithiram.svg",
    titleTa: "என் சரித்திரம்",
    subtitleEn: "EN CHARITHIRAM",
    authorTa: "உ. வே. சாமிநாதையர்",
    badge: "சுயசரிதை · 1940–42 மூலத் தொடர்",
    era: "1855–1942",
    c1: "#1f1235",
    c2: "#312e81",
    c3: "#d97706",
    accent: "#fde68a",
    glyph: "உ",
  },
];

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

for (const c of covers) {
  const titleFontSize = c.titleTa.length > 15 ? 28 : c.titleTa.length > 11 ? 33 : 40;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 600" width="420" height="600">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.c1}" />
      <stop offset="55%" stop-color="${c.c2}" />
      <stop offset="100%" stop-color="${c.c3}" />
    </linearGradient>
    <radialGradient id="glow" cx="75%" cy="22%" r="60%">
      <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${c.accent}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="spine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#020617" stop-opacity="0.55" />
      <stop offset="100%" stop-color="#020617" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="frame" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.accent}" stop-opacity="0.7" />
      <stop offset="50%" stop-color="#ffffff" stop-opacity="0.2" />
      <stop offset="100%" stop-color="${c.accent}" stop-opacity="0.45" />
    </linearGradient>
  </defs>

  <rect width="420" height="600" fill="url(#bg)" rx="16" />
  <rect width="420" height="600" fill="url(#glow)" rx="16" />
  <rect width="26" height="600" fill="url(#spine)" rx="16" />

  <!-- Decorative sacred geometry rings -->
  <circle cx="210" cy="240" r="142" fill="none" stroke="${c.accent}" stroke-opacity="0.14" stroke-width="1.5" />
  <circle cx="210" cy="240" r="108" fill="none" stroke="#ffffff" stroke-opacity="0.09" stroke-width="1" stroke-dasharray="4 6" />
  <circle cx="210" cy="240" r="76" fill="#020617" fill-opacity="0.28" stroke="${c.accent}" stroke-opacity="0.35" stroke-width="1.2" />

  <!-- Subtle outer border -->
  <rect x="20" y="20" width="380" height="560" rx="12" fill="none" stroke="url(#frame)" stroke-width="1.5" />
  <rect x="30" y="30" width="360" height="540" rx="8" fill="none" stroke="#ffffff" stroke-opacity="0.09" stroke-width="1" />

  <!-- Top branding -->
  <text x="210" y="64" text-anchor="middle" fill="${c.accent}" font-family="Plus Jakarta Sans, Segoe UI, sans-serif" font-size="11" font-weight="700" letter-spacing="3">TAMIL DIGITAL LIBRARY</text>
  <line x1="120" y1="78" x2="300" y2="78" stroke="${c.accent}" stroke-opacity="0.4" stroke-width="1" />

  <!-- Central Tamil glyph emblem -->
  <text x="210" y="263" text-anchor="middle" fill="${c.accent}" fill-opacity="0.95" font-family="Noto Sans Tamil, Latha, Nirmala UI, sans-serif" font-size="68" font-weight="800">${escapeXml(c.glyph)}</text>

  <!-- Title -->
  <text x="210" y="378" text-anchor="middle" fill="#f8fafc" font-family="Noto Sans Tamil, Latha, Nirmala UI, sans-serif" font-size="${titleFontSize}" font-weight="800">${escapeXml(c.titleTa)}</text>
  <text x="210" y="408" text-anchor="middle" fill="#cbd5e1" font-family="Plus Jakarta Sans, Segoe UI, sans-serif" font-size="12" font-weight="600" letter-spacing="2.2">${escapeXml(c.subtitleEn)}</text>

  <!-- Divider -->
  <line x1="145" y1="428" x2="275" y2="428" stroke="${c.accent}" stroke-opacity="0.55" stroke-width="1.5" />

  <!-- Author -->
  <text x="210" y="460" text-anchor="middle" fill="#f1f5f9" font-family="Noto Sans Tamil, Latha, Nirmala UI, sans-serif" font-size="18" font-weight="600">${escapeXml(c.authorTa)}</text>
  <text x="210" y="484" text-anchor="middle" fill="#94a3b8" font-family="Noto Sans Tamil, Plus Jakarta Sans, sans-serif" font-size="12">${escapeXml(c.era)}</text>

  <!-- Footer badge -->
  <rect x="48" y="514" width="324" height="36" rx="18" fill="#020617" fill-opacity="0.52" stroke="${c.accent}" stroke-opacity="0.35" stroke-width="1" />
  <text x="210" y="537" text-anchor="middle" fill="${c.accent}" font-family="Noto Sans Tamil, Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700">${escapeXml(c.badge)}</text>
</svg>
`;
  fs.writeFileSync(path.join(coversDir, c.file), svg, "utf8");
}

console.log(`Generated ${covers.length} Tamil book cover SVGs in ${coversDir}`);
