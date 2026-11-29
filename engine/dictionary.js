// engine/dictionary.js - Pure functions for language processing

// Product name mappings (all lowercase)
export const PRODUCT_SYNONYMS = {
  // Milk
  milk: 'milk',
  doodh: 'milk',
  'दूध': 'milk',
  duddh: 'milk',

  // Sugar
  sugar: 'sugar',
  cheeni: 'sugar',
  shakkar: 'sugar',
  'चीनी': 'sugar',
  shakar: 'sugar',

  // Rice
  rice: 'rice',
  chawal: 'rice',
  'चावल': 'rice',
  bhaat: 'rice',

  // Biscuit
  biscuit: 'biscuit',
  biscuits: 'biscuit',
  'बिस्कुट': 'biscuit',
  cookie: 'biscuit',
  cookies: 'biscuit',

  // Groceries (general)
  groceries: 'groceries',
  grocery: 'groceries',
  'सामान': 'groceries',
  saman: 'groceries',
  kirana: 'groceries',
};

// Unit mappings
export const UNIT_SYNONYMS = {
  litre: ['litre', 'liter', 'l', 'लीटर'],
  kg: ['kg', 'kilo', 'kilogram', 'किलो'],
  piece: ['piece', 'pc', 'pcs', 'पीस'],
  packet: ['packet', 'pkt', 'पैकेट'],
  box: ['box', 'डब्बा'],
};

// Credit keywords
export const CREDIT_KEYWORDS = [
  'udhaar', 'उधार', 'khata', 'खाता', 'baad mein', 'बाद में',
  'credit', 'later', 'udhar', 'uddhar'
];

// Payment keywords
export const PAYMENT_KEYWORDS = [
  'diya', 'दिया', 'paid', 'payment', 'jama', 'जमा',
  'paise diye', 'amount diya', 'gave'
];

// Undo/reversal keywords
export const UNDO_KEYWORDS = [
  'galat', 'गलत', 'undo', 'wrong', 'mistake', 'cancel', 'wapas'
];

// Question keywords
export const QUESTION_KEYWORDS = [
  'profit', 'मुनाफा', 'munafa', 'loss', 'नुकसान', 'nuksaan',
  'aaj ka', 'today', 'kal ka', 'yesterday', 'week', 'mahina',
  'month', 'kitna', 'how much', 'what is', 'kahan', 'where',
  'losing money', 'paisa kahan ja raha', 'slowest seller'
];

// Number word to digit mapping (Hindi/Hinglish)
export const NUMBER_WORDS = {
  // Basic numbers
  zero: 0, shoonya: 0, 'शून्य': 0,
  one: 1, ek: 1, 'एक': 1,
  two: 2, do: 2, 'दो': 2,
  three: 3, teen: 3, 'तीन': 3,
  four: 4, chaar: 4, 'चार': 4, char: 4,
  five: 5, paanch: 5, 'पाँच': 5, panch: 5,
  six: 6, chhe: 6, 'छह': 6, che: 6,
  seven: 7, saat: 7, 'सात': 7,
  eight: 8, aath: 8, 'आठ': 8,
  nine: 9, nau: 9, 'नौ': 9,
  ten: 10, das: 10, 'दस': 10,

  // Teens
  eleven: 11, gyarah: 11, 'ग्यारह': 11,
  twelve: 12, baarah: 12, 'बारह': 12,
  thirteen: 13, terah: 13, 'तेरह': 13,
  fourteen: 14, chaudah: 14, 'चौदह': 14,
  fifteen: 15, pandrah: 15, 'पंद्रह': 15,
  sixteen: 16, solah: 16, 'सोलह': 16,
  seventeen: 17, satrah: 17, 'सत्रह': 17,
  eighteen: 18, atharah: 18, 'अठारह': 18,
  nineteen: 19, unnees: 19, 'उन्नीस': 19,

  // Tens
  twenty: 20, bees: 20, 'बीस': 20,
  thirty: 30, tees: 30, 'तीस': 30,
  forty: 40, chaalis: 40, 'चालीस': 40,
  fifty: 50, pachaas: 50, 'पचास': 50,
  sixty: 60, saath: 60, 'साठ': 60,
  seventy: 70, sattar: 70, 'सत्तर': 70,
  eighty: 80, assi: 80, 'अस्सी': 80,
  ninety: 90, nabbe: 90, 'नब्बे': 90,

  // Hundreds
  hundred: 100, sau: 100, 'सौ': 100,

  // Thousands
  thousand: 1000, hazaar: 1000, 'हज़ार': 1000, hazar: 1000,

  // Lakhs
  lakh: 100000, 'लाख': 100000,

  // Crores
  crore: 10000000, 'करोड़': 10000000, karod: 10000000,

  // Fractions
  half: 0.5, aadha: 0.5, 'आधा': 0.5,
  quarter: 0.25, pau: 0.25, 'पाव': 0.25,
  dhai: 2.5, 'ढाई': 2.5,
  saade: 1.5, 'साढ़े': 1.5,
};

// Devanagari word/phrase to Roman transliteration map
export const DEVANAGARI_WORD_MAP = {
  'दूध': 'doodh',
  'चीनी': 'cheeni',
  'चावल': 'chawal',
  'बिस्कुट': 'biscuit',
  'सामान': 'saman',
  'उधार': 'udhaar',
  'खाता': 'khata',
  'गलत': 'galat',
  'दिया': 'diya',
  'जमा': 'jama',
  'मुनाफा': 'munafa',
  'नुकसान': 'nuksaan',
  'आधा': 'aadha',
  'ढाई': 'dhai',
  'साढ़े': 'saade',
  'पाव': 'pau',
  'किलो': 'kilo',
  'लीटर': 'litre',
  'पैकेट': 'packet',
};

// Devanagari character to Roman transliteration map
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

// Default product catalog with prices and costs
export const DEFAULT_PRODUCTS = {
  milk: { name: 'Milk', sellPrice: 60, costPrice: 50, unit: 'litre', stock: 20 },
  sugar: { name: 'Sugar', sellPrice: 45, costPrice: 40, unit: 'kg', stock: 10 },
  rice: { name: 'Rice', sellPrice: 55, costPrice: 48, unit: 'kg', stock: 25 },
  biscuit: { name: 'Biscuit', sellPrice: 10, costPrice: 8, unit: 'piece', stock: 50 },
  groceries: { name: 'Groceries', sellPrice: 0, costPrice: 0, unit: 'piece', stock: 0 },
};

/**
 * Normalize text: remove punctuation, lowercase, handle currency symbols
 */
export function normalizeText(text) {
  if (!text) return '';

  // Remove currency symbol but keep the number
  let normalized = text.replace(/₹/g, '').replace(/Rs/gi, '');

  // Remove common punctuation except spaces
  normalized = normalized.replace(/[.,!?;:'"()\[\]{}]/g, ' ');

  // Convert multiple spaces to single space
  normalized = normalized.replace(/\s+/g, ' ').trim();

  // Lowercase
  normalized = normalized.toLowerCase();

  return normalized;
}

/**
 * Transliterate Devanagari to Roman (word-level first, then character-level fallback)
 */
export function transliterateDevanagari(text) {
  if (!text) return '';

  let result = text;
  for (const [dev, roman] of Object.entries(DEVANAGARI_WORD_MAP)) {
    result = result.replace(new RegExp(dev, 'g'), roman);
  }

  let output = '';
  for (const char of result) {
    output += DEVANAGARI_TO_ROMAN[char] || char;
  }

  return output;
}

/**
 * Clean input text completely
 */
export function cleanInput(text) {
  if (!text) return '';

  // First transliterate if contains Devanagari
  if (/[\u0900-\u097F]/.test(text)) {
    text = transliterateDevanagari(text);
  }

  // Then normalize
  return normalizeText(text);
}

/**
 * Parse number words to digits
 * Handles: "dhai sau" = 250, "saade chaar sau" = 450, etc.
 */
export function parseNumberWords(text) {
  if (!text) return null;

  // First try to find explicit numbers (digits)
  const digitMatch = text.match(/(\d+[,.]?\d*)/);
  if (digitMatch) {
    return parseFloat(digitMatch[1].replace(/,/g, ''));
  }

  // Try to parse number words
  const words = text.toLowerCase().trim().split(/\s+/);
  let total = 0;
  let current = 0;
  let hasNumberWord = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];

    // Check for special patterns like "dhai", "saade"
    if (word === 'dhai' || word === 'ढाई') {
      current = 2.5;
      hasNumberWord = true;
      continue;
    }

    if (word === 'saade' || word === 'साढ़े') {
      // Next word should be a number
      if (i + 1 < words.length) {
        const nextNum = NUMBER_WORDS[words[i + 1]];
        if (nextNum && nextNum < 100) {
          current = nextNum + 0.5;
          i++; // Skip next word
          hasNumberWord = true;
          continue;
        }
      }
    }

    const numValue = NUMBER_WORDS[word];
    if (numValue !== undefined) {
      hasNumberWord = true;

      if (numValue >= 1000) {
        // Multiplier (hazaar, lakh, crore)
        if (current === 0) current = 1;
        total += current * numValue;
        current = 0;
      } else if (numValue === 100) {
        // Hundred
        if (current === 0) current = 1;
        current *= 100;
      } else {
        // Regular number
        if (current > 0 && numValue < 10) {
          // Adding units to tens (e.g., "bees paanch" = 25)
          current += numValue;
        } else if (current === 0 || numValue >= 10) {
          current = numValue;
        } else {
          current += numValue;
        }
      }
    }
  }

  total += current;

  return hasNumberWord ? total : null;
}

/**
 * Extract all numbers from text (both digits and words)
 */
export function extractNumbers(text) {
  if (!text) return [];
  const numbers = [];

  // Find digit numbers
  const digitMatches = text.matchAll(/(\d+[,.]?\d*)/g);
  for (const match of digitMatches) {
    numbers.push(parseFloat(match[1].replace(/,/g, '')));
  }

  // Find number words
  const wordNum = parseNumberWords(text);
  if (wordNum !== null && !numbers.includes(wordNum)) {
    numbers.push(wordNum);
  }

  return numbers;
}

/**
 * Detect language from text
 */
export function detectLanguage(text) {
  if (!text) return 'en';

  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hindiWords = ['ka', 'ke', 'ki', 'ne', 'mein', 'liya', 'diya', 'doodh', 'cheeni'];
  const lowerText = text.toLowerCase();

  const hindiWordCount = hindiWords.filter(w => lowerText.includes(w)).length;

  if (hasDevanagari) return 'hi';
  if (hindiWordCount >= 2) return 'hinglish';
  return 'en';
}

/**
 * Map unit synonyms to standard units
 */
export function normalizeUnit(unit) {
  if (!unit) return 'piece';

  unit = unit.toLowerCase();

  for (const [standard, synonyms] of Object.entries(UNIT_SYNONYMS)) {
    if (synonyms.includes(unit)) {
      return standard;
    }
  }

  return unit;
}

/**
 * Map product name to canonical name
 */
export function normalizeProduct(name) {
  if (!name) return null;

  name = name.toLowerCase().trim();
  return PRODUCT_SYNONYMS[name] || null;
}

/**
 * Check if text contains credit intent
 */
export function isCreditIntent(text) {
  const cleaned = cleanInput(text);
  return CREDIT_KEYWORDS.some(keyword => cleaned.includes(keyword));
}

/**
 * Check if text contains payment intent
 */
export function isPaymentIntent(text) {
  const cleaned = cleanInput(text);
  return PAYMENT_KEYWORDS.some(keyword => cleaned.includes(keyword));
}

/**
 * Check if text is an undo request
 */
export function isUndoRequest(text) {
  const cleaned = cleanInput(text);
  return UNDO_KEYWORDS.some(keyword => cleaned.includes(keyword));
}

/**
 * Check if text is a question
 */
export function isQuestion(text) {
  const cleaned = cleanInput(text);
  return QUESTION_KEYWORDS.some(keyword => cleaned.includes(keyword));
}
