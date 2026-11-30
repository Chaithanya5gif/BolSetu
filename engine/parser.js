// engine/parser.js - Voice text to structured transaction

import {
  cleanInput,
  extractNumbers,
  normalizeProduct,
  normalizeUnit,
  detectLanguage,
  CREDIT_KEYWORDS,
  PAYMENT_KEYWORDS,
  UNDO_KEYWORDS,
  QUESTION_KEYWORDS,
  DEFAULT_PRODUCTS,
  NUMBER_WORDS
} from './dictionary.js';

// Common Indian customer names list for matching and fuzzy distance
const KNOWN_NAMES = [
  'ramesh', 'suresh', 'mahesh', 'ganesh', 'rajesh', 'dinesh',
  'amit', 'rahul', 'vikram', 'sanjay', 'vijay', 'anil', 'sunil',
  'manoj', 'prakash', 'deepak', 'ashok', 'mohan', 'sohan', 'rohan',
  'mohit', 'rohit', 'kapil', 'arun', 'varun', 'tarun', 'naveen',
  'pawan', 'kiran', 'geeta', 'seeta', 'sita', 'meena', 'reena',
  'priya', 'pooja', 'anita', 'sunita', 'radha', 'shyam'
];

/**
 * Parse voice input into structured transaction intent
 * @param {string} text Raw voice / typed text
 * @param {Array<string>} existingCustomers Optional array of known customer names
 * @returns {Object} Structured intent object
 */
export function parseInput(text, existingCustomers = []) {
  if (!text || !text.trim()) {
    return createUnknown('Empty input', 'en');
  }

  const originalText = text.trim();
  const lang = detectLanguage(originalText);
  const cleaned = cleanInput(originalText);

  // 1. Undo Intent Check
  if (isUndo(cleaned)) {
    return {
      type: 'undo',
      customer: null,
      items: [],
      amount: 0,
      lang,
      confidence: 1.0,
      flags: []
    };
  }

  // 2. Question Intent Check
  if (isQuestion(cleaned)) {
    return parseQuestionIntent(cleaned, lang);
  }

  // 3. Payment Intent Check
  if (isPayment(cleaned)) {
    const payment = parsePaymentIntent(cleaned, originalText, lang, existingCustomers);
    if (payment.confidence > 0.3) {
      return payment;
    }
  }

  // 4. Sale / Credit Intent Check
  const saleOrCredit = parseSaleOrCreditIntent(cleaned, originalText, lang, existingCustomers);
  if (saleOrCredit.confidence > 0.3) {
    return saleOrCredit;
  }

  // 5. Unrecognized / Noise
  return createUnknown("I didn't understand. Please say it like: 2 doodh", lang);
}

function isUndo(text) {
  const words = text.split(/\s+/);
  return UNDO_KEYWORDS.some(kw => words.includes(kw) || text === kw);
}

function isQuestion(text) {
  return QUESTION_KEYWORDS.some(kw => text.includes(kw)) ||
         text.includes('?') ||
         text.startsWith('what') ||
         text.startsWith('where') ||
         text.startsWith('how');
}

function isPayment(text) {
  return PAYMENT_KEYWORDS.some(kw => new RegExp(`\\b${kw}\\b`).test(text));
}

function parseQuestionIntent(text, lang) {
  const flags = [];
  let questionType = 'summary';

  if (text.includes('profit') || text.includes('munafa') || text.includes('fayda')) {
    flags.push('profit_question');
    questionType = 'profit';
  } else if (text.includes('loss') || text.includes('nuksaan') || text.includes('losing money') || text.includes('slowest')) {
    flags.push('loss_question');
    questionType = 'loss';
  } else if (text.includes('stock') || text.includes('inventory')) {
    flags.push('stock_question');
    questionType = 'stock';
  } else {
    flags.push('today_summary');
  }

  return {
    type: 'question',
    customer: null,
    items: [],
    amount: 0,
    lang,
    confidence: 0.95,
    flags,
    questionType
  };
}

function parsePaymentIntent(cleaned, original, lang, existingCustomers) {
  const customerResult = extractCustomer(cleaned, original, existingCustomers);
  const numbers = extractNumbers(cleaned);
  const flags = customerResult ? [...customerResult.flags] : [];

  let amount = 0;
  if (numbers.length > 0) {
    amount = numbers[numbers.length - 1]; // Payment typically specifies one amount
  }

  return {
    type: 'payment',
    customer: customerResult ? customerResult.name : null,
    items: [],
    amount,
    lang,
    confidence: amount > 0 ? 0.9 : 0.4,
    flags
  };
}

function parseSaleOrCreditIntent(cleaned, original, lang, existingCustomers) {
  const isCredit = CREDIT_KEYWORDS.some(kw => new RegExp(`\\b${kw}\\b`).test(cleaned));
  const customerResult = extractCustomer(cleaned, original, existingCustomers);
  const flags = customerResult ? [...customerResult.flags] : [];

  // Extract catalog items
  const items = extractItemsFromText(cleaned);
  let totalAmount = 0;

  for (const item of items) {
    totalAmount += item.qty * item.price;
  }

  // Extract explicit amount if mentioned (e.g., "worth 450", "450 ka", "₹450")
  const numbers = extractNumbers(cleaned);
  let explicitAmount = null;

  // Patterns like "450 ka", "worth 450", "450 rupees"
  const amountPattern = /(\d+(?:\.\d+)?)\s*(?:ka|rs|rupees|worth|rupaye)/i;
  const match = cleaned.match(amountPattern);
  if (match) {
    explicitAmount = parseFloat(match[1]);
  } else if (numbers.length > 0 && items.length === 0) {
    explicitAmount = numbers[0];
  } else if (numbers.length > 0 && items.length === 1 && items[0].product === 'groceries') {
    explicitAmount = numbers[0];
  }

  // If groceries without item price
  if (items.some(it => it.product === 'groceries')) {
    const grocItem = items.find(it => it.product === 'groceries');
    if (explicitAmount) {
      grocItem.price = explicitAmount;
      totalAmount = explicitAmount;
    }
  }

  const finalAmount = explicitAmount !== null ? explicitAmount : totalAmount;

  // If groceries wasn't extracted as an item but credit/sale with amount occurred
  if (items.length === 0 && finalAmount > 0 && (isCredit || customerResult)) {
    items.push({
      product: 'groceries',
      qty: 1,
      unit: 'piece',
      price: finalAmount
    });
  }

  // Confidence calculation
  let confidence = 0;
  if (items.length > 0 && finalAmount > 0) {
    confidence = 0.9;
  } else if (items.length > 0 || finalAmount > 0) {
    confidence = 0.6;
  }

  // Intent type
  let type = 'sale';
  if (isCredit) {
    type = 'credit';
    if (!customerResult) {
      flags.push('missing_customer');
      confidence = Math.min(confidence, 0.5);
    }
  }

  return {
    type,
    customer: customerResult ? customerResult.name : null,
    items,
    amount: finalAmount,
    lang,
    confidence,
    flags
  };
}

/**
 * Extracts items and quantities from text
 */
function extractItemsFromText(text) {
  const items = [];
  const words = text.split(/\s+/);
  let i = 0;

  while (i < words.length) {
    const word = words[i];

    // Check if current word is a number
    let qty = null;
    if (/^\d+(?:\.\d+)?$/.test(word)) {
      qty = parseFloat(word);
    } else if (NUMBER_WORDS[word] !== undefined) {
      qty = NUMBER_WORDS[word];
    }

    if (qty !== null && qty > 0) {
      let lookAhead = i + 1;
      let unit = null;
      let productName = null;

      // Check next word for unit
      if (lookAhead < words.length) {
        const potentialUnit = normalizeUnit(words[lookAhead]);
        if (['litre', 'kg', 'piece', 'packet', 'box'].includes(potentialUnit)) {
          unit = potentialUnit;
          lookAhead++;
        }
      }

      // Skip connecting prepositions like "of", "ka", "ki", "ke" between unit and product (e.g. "2 litres of milk")
      if (lookAhead < words.length && ['of', 'ka', 'ki', 'ke'].includes(words[lookAhead])) {
        lookAhead++;
      }

      // Check next word for product
      if (lookAhead < words.length) {
        const candidate = words[lookAhead];
        const prod = normalizeProduct(candidate);
        if (prod) {
          productName = prod;
          lookAhead++;
        }
      }

      if (productName) {
        const catalogProduct = DEFAULT_PRODUCTS[productName];
        items.push({
          product: productName,
          qty,
          unit: unit || catalogProduct?.unit || 'piece',
          price: catalogProduct?.sellPrice || 0
        });
        i = lookAhead;
        continue;
      }
    }

    // Direct product mention without preceding number (e.g., "groceries worth 450", "groceries")
    const directProd = normalizeProduct(word);
    if (directProd) {
      // Check if already captured
      const exists = items.some(it => it.product === directProd);
      if (!exists) {
        const catalogProduct = DEFAULT_PRODUCTS[directProd];
        items.push({
          product: directProd,
          qty: 1,
          unit: catalogProduct?.unit || 'piece',
          price: catalogProduct?.sellPrice || 0
        });
      }
    }

    i++;
  }

  return items;
}

/**
 * Extracts customer name with fuzzy matching and check_later / new_customer flags
 */
function extractCustomer(cleaned, original, existingCustomers = []) {
  const allKnown = Array.from(new Set([...existingCustomers.map(c => c.toLowerCase()), ...KNOWN_NAMES]));
  const words = cleaned.split(/\s+/);

  // Common skip words that shouldn't be names
  const stopWords = new Set([
    'sold', 'took', 'worth', 'credit', 'paid', 'payment', 'on', 'of', 'in', 'ka', 'ke', 'ki', 'ne', 'ko', 'se',
    'udhaar', 'khata', 'diya', 'doodh', 'cheeni', 'chawal', 'biscuit', 'groceries', 'litre', 'kilo', 'kg'
  ]);

  // Look for exact match first
  for (const word of words) {
    if (stopWords.has(word)) continue;
    if (allKnown.includes(word)) {
      return {
        name: capitalize(word),
        flags: existingCustomers.some(c => c.toLowerCase() === word) ? [] : ['new_customer']
      };
    }
  }

  // Look for 1-character typo (e.g. "Rames" -> "Ramesh")
  for (const word of words) {
    if (stopWords.has(word) || word.length < 4) continue;
    for (const known of allKnown) {
      if (levenshteinDistance(word, known) === 1) {
        return {
          name: capitalize(known),
          flags: ['check_later']
        };
      }
    }
  }

  // Look for grammatical patterns: "X ne ...", "X took ...", "X paid ...", "X ke khate mein"
  const patterns = [
    /^([a-z]{3,15})\s+(?:ne|took|paid|gave|ko)\b/i,
    /\b(?:ke|ki|ka)\s+khate\s+mein\s+([a-z]{3,15})/i,
    /([a-z]{3,15})\s+(?:ke|ki|ka)\s+(?:khata|khate|udhaar)/i
  ];

  for (const pat of patterns) {
    const match = cleaned.match(pat);
    if (match) {
      const candidate = match[1].toLowerCase();
      if (!stopWords.has(candidate) && candidate.length >= 3) {
        // Check near match
        for (const known of allKnown) {
          if (levenshteinDistance(candidate, known) === 1) {
            return { name: capitalize(known), flags: ['check_later'] };
          }
        }
        return { name: capitalize(candidate), flags: ['new_customer'] };
      }
    }
  }

  return null;
}

function levenshteinDistance(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function createUnknown(message, lang = 'en') {
  return {
    type: 'unknown',
    customer: null,
    items: [],
    amount: 0,
    lang,
    confidence: 0,
    flags: ['not_understood'],
    message
  };
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}
