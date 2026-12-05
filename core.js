// محرك السيناريو — نواة الأدوات: عشوائية ثابتة (seeded)، نصوص، مساعدات عربية.
export const ENGINE_VERSION = '1.0.0';

export function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const s = typeof seed === 'number' ? seed : hashStr(String(seed));
  const next = mulberry32(s);
  const api = {
    next,
    int: (n) => Math.floor(next() * n),
    float: () => next(),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    picks(arr, n) {
      const copy = arr.slice();
      api.shuffle(copy);
      return copy.slice(0, Math.max(0, Math.min(n, copy.length)));
    },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    weighted(pairs) {
      // pairs: [[value, weight], ...]
      const total = pairs.reduce((a, p) => a + p[1], 0);
      let r = next() * total;
      for (const [v, w] of pairs) { r -= w; if (r <= 0) return v; }
      return pairs[pairs.length - 1][0];
    }
  };
  return api;
}

export const pad2 = (n) => String(n).padStart(2, '0');
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const uniq = (arr) => Array.from(new Set(arr));
export const words = (s) => (s || '').trim().split(/\s+/).filter(Boolean);
export const wc = (s) => words(s).length;

export function slugify(s) {
  return String(s).trim().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '').slice(0, 60) || 'project';
}

export function fill(tpl, vars) {
  return String(tpl).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
}

export function joinAr(items, conj = ' و') {
  const a = items.filter(Boolean);
  if (a.length === 0) return '';
  if (a.length === 1) return a[0];
  return a.slice(0, -1).join('، ') + conj + a[a.length - 1];
}

// تحويل رقم لترتيب عربي مقروء (مشهد ٣)
export function arNum(n) {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(n).split('').map((d) => map[+d] || d).join('');
}

export function nowISO() {
  return new Date().toISOString();
}

export function titleCase(s) {
  return String(s).replace(/(^|\s)(\p{L})/gu, (m, sp, ch) => sp + ch.toUpperCase());
}

export function normalizeSheets(input) {
  if (!input) return [];
  let arr = [];
  if (typeof input === 'string') {
    const t = input.trim();
    if (t.startsWith('[') || t.startsWith('{')) {
      try { const j = JSON.parse(t); arr = Array.isArray(j) ? j : (j.characters || []); } catch (e) { arr = []; }
    }
    if (!arr.length) {
      arr = t.split(/\n+/).map((line) => {
        const m = line.split(/[:：|]/);
        if (m.length < 2) return null;
        return { name: m[0].trim(), tokens: m.slice(1).join(' ').split(/[,،;؛]+/).map((x) => x.trim()).filter(Boolean) };
      }).filter(Boolean);
    }
  } else if (Array.isArray(input)) arr = input;
  return arr.map((s) => ({
    name: String(s.name || s.character || '').trim(),
    tokens: (Array.isArray(s.tokens) ? s.tokens : String(s.tokens || s.sheet || '').split(/[,،;؛]+/)).map((x) => String(x).trim()).filter(Boolean)
  })).filter((s) => s.name && s.tokens.length);
}

const SHEET_NOUN = {
  'قميص': 'shirt', 'جاكيت': 'jacket', 'معطف': 'coat', 'فستان': 'dress', 'بنطلون': 'trousers',
  'جلباب': 'galabeya', 'عباءة': 'cloak', 'عمامة': 'turban', 'قبعة': 'hat', 'وشاح': 'scarf',
  'حزام': 'belt', 'حذاء': 'shoes', 'نظارة': 'glasses', 'ساعة': 'watch', 'خاتم': 'ring',
  'قلادة': 'necklace', 'ميدالية': 'medallion', 'شارة': 'badge', 'حقيبة': 'bag', 'عصا': 'cane',
  'سكين': 'knife', 'سيف': 'sword', 'بندقية': 'rifle', 'مسدس': 'pistol', 'شعر': 'hair',
  'عيون': 'eyes', 'لحية': 'beard', 'وجه': 'face', 'يد': 'hand', 'وشم': 'tattoo', 'حلاقة': 'haircut'
};
const SHEET_ADJ = {
  'قطني': 'cotton', 'صوف': 'wool', 'جلد': 'leather', 'حرير': 'silk', 'كتان': 'linen',
  'مطواة': 'folding', 'طويل': 'long', 'قصير': 'short', 'عريض': 'broad', 'نحيف': 'thin',
  'أبيض': 'white', 'أسود': 'black', 'أحمر': 'red', 'أزرق': 'blue', 'كحلي': 'navy blue',
  'أخضر': 'green', 'أصفر': 'yellow', 'رمادي': 'grey', 'بيج': 'beige', 'ذهبي': 'gold',
  'فضي': 'silver', 'نحاسي': 'brass', 'نحاسية': 'brass', 'بني': 'brown', 'بني غامق': 'dark brown',
  'مخطط': 'striped', 'مبلل': 'wet', 'مهترئ': 'worn', 'قديم': 'old', 'جديد': 'new', 'واسع': 'loose'
};
const SHEET_OTHER = {
  'الأمانة': 'honesty', 'الصياد': 'fisherman', 'الشرطة': 'police', 'العائلة': 'family',
  'الحكيم': 'the sage', 'الميناء': 'the harbour', 'البحر': 'the sea', 'المفتاح': 'key'
};

function sheetToken(tok) {
  const words = String(tok).replace(/[\u064B-\u0652]/g, '').split(/\s+/).filter(Boolean);
  const nouns = [], adjs = [], others = [];
  for (const w of words) {
    const bare = w.replace(/^ال/, '');
    if (SHEET_NOUN[w] || SHEET_NOUN[bare]) nouns.push(SHEET_NOUN[w] || SHEET_NOUN[bare]);
    else if (SHEET_ADJ[w] || SHEET_ADJ[bare]) adjs.push(SHEET_ADJ[w] || SHEET_ADJ[bare]);
    else if (SHEET_OTHER[w]) others.push(SHEET_OTHER[w]);
    else if (/^[A-Za-z]/.test(w)) nouns.push(w);
    else others.push(w);
  }
  const COLOUR = new Set(['white', 'black', 'red', 'blue', 'navy blue', 'green', 'yellow', 'grey', 'beige', 'gold', 'silver', 'brass', 'brown', 'dark brown']);
  const colourAdjs = adjs.filter((a) => COLOUR.has(a));
  const otherAdjs = adjs.filter((a) => !COLOUR.has(a));
  const head = nouns.length > 1 ? [nouns[nouns.length - 1], ...nouns.slice(0, -1)] : nouns;
  const words2 = head.length === 1 && others.length
    ? [...colourAdjs, ...otherAdjs, ...others, ...head]
    : [...colourAdjs, ...otherAdjs, ...head, ...others];
  return words2.join(' ').trim();
}

export function sheetToEnglish(tokens) {
  return (tokens || []).map(sheetToken).filter(Boolean).join(', ');
}
