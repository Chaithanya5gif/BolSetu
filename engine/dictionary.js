// engine/dictionary.js - Pure functions for language processing, transliteration, numbers, and vocabulary

// Default starting catalog as specified
export const DEFAULT_PRODUCTS = {
  milk: { name: 'Milk', sellPrice: 60, costPrice: 50, unit: 'litre', stock: 20 },
  sugar: { name: 'Sugar', sellPrice: 45, costPrice: 40, unit: 'kg', stock: 10 },
  rice: { name: 'Rice', sellPrice: 55, costPrice: 48, unit: 'kg', stock: 25 },
  biscuit: { name: 'Biscuit', sellPrice: 10, costPrice: 8, unit: 'piece', stock: 50 },
  groceries: { name: 'Groceries', sellPrice: 0, costPrice: 0, unit: 'piece', stock: 0 },
};

// Product synonyms (lowercase, including Romanized Hindi, Devanagari, and English)
export const PRODUCT_SYNONYMS = {
  // Milk
  milk: 'milk',
  doodh: 'milk',
  dudh: 'milk',
  duddh: 'milk',
  'दूध': 'milk',
  
  // Sugar
  sugar: 'sugar',
  cheeni: 'sugar',
  chini: 'sugar',
  shakkar: 'sugar',
  shakar: 'sugar',
  'चीनी': 'sugar',
  'शक्कर': 'sugar',
  
  // Rice
  rice: 'rice',
  chawal: 'rice',
  chawl: 'rice',
  bhaat: 'rice',
  bhat: 'rice',
  'चावल': 'rice',
  
  // Biscuit
  biscuit: 'biscuit',
  biscuits: 'biscuit',
  cookie: 'biscuit',
  cookies: 'biscuit',
  'बिस्कुट': 'biscuit',
  'बिस्कुट्स': 'biscuit',
  
  // General Groceries
  groceries: 'groceries',
  grocery: 'groceries',
  saman: 'groceries',
  saaman: 'groceries',
  kirana: 'groceries',
  'सामान': 'groceries',
  'किराना': 'groceries',
};

// Units mapping
export const UNIT_SYNONYMS = {
  litre: ['litre', 'liter', 'litres', 'liters', 'l', 'ltr', 'लीटर'],
  kg: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms', 'किलो', 'किलोग्राम'],
  piece: ['piece', 'pieces', 'pc', 'pcs', 'पीस'],
  packet: ['packet', 'packets', 'pkt', 'pkts', 'पैकेट'],
  box: ['box', 'boxes', 'डब्बा', 'डिब्बा'],
};

// Credit keywords
export const CREDIT_KEYWORDS = [
  'udhaar', 'udhar', 'uddhar', 'khata', 'khate', 'baad mein', 'baad me',
  'baad mein dega', 'baad me dega', 'credit', 'on credit', 'borrow', 'lent',
  'उधार', 'खाता', 'खाते', 'बाद में'
];

// Payment keywords
export const PAYMENT_KEYWORDS = [
  'paid', 'payment', 'diya', 'diye', 'de diya', 'jama', 'jama kiye', 'jama kiya',
  'paise diye', 'chuka diya', 'received', 'gave', 'settled',
  'दिया', 'दिए', 'जमा', 'चुका'
];

// Undo keywords
export const UNDO_KEYWORDS = [
  'galat', 'undo', 'wrong', 'mistake', 'cancel', 'wapas', 'galti',
  'गलत', 'वापस', 'रद्द'
];

// Question keywords
export const QUESTION_KEYWORDS = [
  'profit', 'munafa', 'fayda', 'loss', 'nuksaan', 'nuksan', 'losing money',
  'aaj ka', 'today', 'kal ka', 'yesterday', 'kitna', 'how much', 'what is',
  'where', 'kahan', 'slowest', 'slowest seller', 'stock', 'inventory',
  'मुनाफा', 'नुकसान', 'फायदा', 'स्टॉक'
];

// Hindi & English number words map
export const NUMBER_WORDS = {
  zero: 0, shoonya: 0, 'शून्य': 0,
  one: 1, ek: 1, 'एक': 1,
  two: 2, do: 2, 'दो': 2,
  three: 3, teen: 3, 'तीन': 3,
  four: 4, chaar: 4, char: 4, 'चार': 4,
  five: 5, paanch: 5, panch: 5, 'पाँच': 5, 'पांच': 5,
  six: 6, chhe: 6, che: 6, 'छह': 6,
  seven: 7, saat: 7, 'सात': 7,
  eight: 8, aath: 8, 'आठ': 8,
  nine: 9, nau: 9, 'नौ': 9,
  ten: 10, das: 10, 'दस': 10,
  eleven: 11, gyarah: 11, 'ग्यारह': 11,
  twelve: 12, baarah: 12, 'बारह': 12,
  thirteen: 13, terah: 13, 'तेरह': 13,
  fourteen: 14, chaudah: 14, 'चौदह': 14,
  fifteen: 15, pandrah: 15, 'पंद्रह': 15,
  sixteen: 16, solah: 16, 'सोलह': 16,
  seventeen: 17, satrah: 17, 'सत्रह': 17,
  eighteen: 18, atharah: 18, 'अठारह': 18,
  nineteen: 19, unnees: 19, 'उन्नीस': 19,
  twenty: 20, bees: 20, 'बीस': 20,
  thirty: 30, tees: 30, 'तीस': 30,
  forty: 40, chaalis: 40, 'चालीस': 40,
  fifty: 50, pachaas: 50, 'पचास': 50,
  sixty: 60, saath: 60, 'साठ': 60,
  seventy: 70, sattar: 70, 'सत्तर': 70,
  eighty: 80, assi: 80, 'अस्सी': 80,
  ninety: 90, nabbe: 90, 'नब्बे': 90,
  hundred: 100, sau: 100, 'सौ': 100,
  thousand: 1000, hazaar: 1000, hazar: 1000, 'हज़ार': 1000, 'हजार': 1000,
  lakh: 100000, 'लाख': 100000,
  crore: 10000000, karod: 10000000, 'करोड़': 10000000,
  half: 0.5, aadha: 0.5, 'आधा': 0.5,
  quarter: 0.25, pau: 0.25, 'पाव': 0.25,
  dhai: 2.5, 'ढाई': 2.5,
  saade: 1.5, 'साढ़े': 1.5,
};

// Word-level transliteration dictionary for key business vocabulary
export const DEVANAGARI_WORD_MAP = {
  'दूध': 'doodh',
  'चीनी': 'cheeni',
  'शक्कर': 'shakkar',
  'चावल': 'chawal',
  'बिस्कुट': 'biscuit',
  'सामान': 'groceries',
  'किराना': 'groceries',
  'उधार': 'udhaar',
  'खाता': 'khata',
  'खाते': 'khata',
  'गलत': 'galat',
  'वापस': 'wapas',
  'दिया': 'diya',
  'दिए': 'diya',
  'जमा': 'jama',
  'मुनाफा': 'munafa',
  'नुकसान': 'nuksaan',
  'फायदा': 'munafa',
  'आधा': 'aadha',
  'ढाई': 'dhai',
  'साढ़े': 'saade',
  'पाव': 'pau',
  'किलो': 'kilo',
  'लीटर': 'litre',
  'पैकेट': 'packet',
};

// Character-by-character transliteration fallback
export const DEVANAGARI_TO_ROMAN = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh',
  'न': 'n', 'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'bh',
  'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क्ष': 'ksh', 'त्र': 'tr', 'ज्ञ': 'gy',
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ं': 'n', 'ः': 'h', '्': '',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

/**
 * Transliterates Devanagari text to Roman English
 */
export function transliterateDevanagari(text) {
  if (!text) return '';
  let result = text;
  
  // Replace recognized words first
  for (const [dev, roman] of Object.entries(DEVANAGARI_WORD_MAP)) {
    result = result.replace(new RegExp(dev, 'g'), ' ' + roman + ' ');
  }

  // Replace remaining individual characters
  let output = '';
  for (const char of result) {
    output += DEVANAGARI_TO_ROMAN[char] !== undefined ? DEVANAGARI_TO_ROMAN[char] : char;
  }

  return output.replace(/\s+/g, ' ').trim();
}

/**
 * Clean and normalize text: removes punctuation, handles currency symbols, lowercase
 */
export function cleanInput(text) {
  if (!text) return '';
  
  // Transliterate Devanagari if present
  let cleaned = /[\u0900-\u097F]/.test(text) ? transliterateDevanagari(text) : text;
  
  // Strip currency symbols ₹, Rs, Rs. but preserve digits
  cleaned = cleaned.replace(/₹/g, ' ').replace(/rs\.?/gi, ' ');
  
  // Remove commas in numbers like 1,50,000 -> 150000
  cleaned = cleaned.replace(/(\d),(\d)/g, '$1$2');
  
  // Remove special punctuation except spaces
  cleaned = cleaned.replace(/[.,!?;:'"()\[\]{}_+\-*/\\#@%^&=<>~`]/g, ' ');
  
  // Normalize whitespace & lowercase
  return cleaned.replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Parses number words into a numerical value: "dhai sau" -> 250, "saade chaar sau" -> 450
 */
export function parseNumberWords(text) {
  if (!text) return null;
  
  // Explicit digit check
  const digitMatch = text.match(/(\d+(?:\.\d+)?)/);
  if (digitMatch) {
    return parseFloat(digitMatch[1]);
  }

  const words = text.toLowerCase().trim().split(/\s+/);
  let total = 0;
  let current = 0;
  let hasNumber = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];

    if (word === 'dhai') {
      current = 2.5;
      hasNumber = true;
      continue;
    }

    if (word === 'saade') {
      if (i + 1 < words.length) {
        const nextVal = NUMBER_WORDS[words[i + 1]];
        if (nextVal !== undefined && nextVal < 100) {
          current = nextVal + 0.5;
          i++;
          hasNumber = true;
          continue;
        }
      }
    }

    const val = NUMBER_WORDS[word];
    if (val !== undefined) {
      hasNumber = true;
      if (val === 100) {
        current = (current === 0 ? 1 : current) * 100;
      } else if (val >= 1000) {
        current = (current === 0 ? 1 : current) * val;
        total += current;
        current = 0;
      } else {
        if (current > 0 && val < 10) {
          current += val;
        } else {
          current = val;
        }
      }
    }
  }

  total += current;
  return hasNumber ? total : null;
}

/**
 * Extracts all numbers (digits or number phrases) from text
 */
export function extractNumbers(text) {
  if (!text) return [];
  const numbers = [];
  const cleaned = cleanInput(text);

  const digitMatches = cleaned.matchAll(/(\d+(?:\.\d+)?)/g);
  for (const match of digitMatches) {
    numbers.push(parseFloat(match[1]));
  }

  const wordNum = parseNumberWords(cleaned);
  if (wordNum !== null && !numbers.includes(wordNum)) {
    numbers.push(wordNum);
  }

  return numbers;
}

/**
 * Detect language of original utterance
 */
export function detectLanguage(text) {
  if (!text) return 'en';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  
  const lower = text.toLowerCase();
  const hindiMarkers = [
    'ne', 'ka', 'ki', 'ke', 'ko', 'mein', 'me', 'se', 'liye', 'liya',
    'diya', 'diye', 'udhaar', 'khata', 'chawal', 'doodh', 'cheeni', 'aaj', 'kitna'
  ];
  const count = hindiMarkers.filter(m => new RegExp(`\\b${m}\\b`).test(lower)).length;
  
  if (count >= 1) return 'hinglish';
  return 'en';
}

/**
 * Maps unit synonyms to canonical unit name
 */
export function normalizeUnit(unit) {
  if (!unit) return 'piece';
  const u = unit.toLowerCase();
  for (const [canonical, syns] of Object.entries(UNIT_SYNONYMS)) {
    if (syns.includes(u)) return canonical;
  }
  return u;
}

export function normalizeProduct(name) {
  if (!name) return null;
  const n = name.toLowerCase().trim();
  return PRODUCT_SYNONYMS[n] || null;
}

export function normalizeText(text) {
  return cleanInput(text);
}

export function isCreditIntent(text) {
  const cleaned = cleanInput(text);
  return CREDIT_KEYWORDS.some(kw => new RegExp(`\\b${kw}\\b`).test(cleaned));
}

export function isPaymentIntent(text) {
  const cleaned = cleanInput(text);
  return PAYMENT_KEYWORDS.some(kw => new RegExp(`\\b${kw}\\b`).test(cleaned));
}

export function isUndoRequest(text) {
  const cleaned = cleanInput(text);
  const words = cleaned.split(/\s+/);
  return UNDO_KEYWORDS.some(kw => words.includes(kw) || cleaned === kw);
}

export function isQuestion(text) {
  const cleaned = cleanInput(text);
  return QUESTION_KEYWORDS.some(kw => cleaned.includes(kw)) || cleaned.includes('?');
}

