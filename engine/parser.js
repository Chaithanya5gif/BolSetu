// engine/parser.js - Voice text to structured transaction

import {
  cleanInput,
  extractNumbers,
  normalizeProduct,
  normalizeUnit,
  isCreditIntent,
  isPaymentIntent,
  isUndoRequest,
  isQuestion,
  detectLanguage,
  DEFAULT_PRODUCTS
} from './dictionary.js';

/**
 * Parse voice input into structured intent
 * Returns: {type, customer, items, amount, lang, confidence, flags}
 */
export function parseInput(text) {
  if (!text || !text.trim()) {
    return createUnknown('Empty input');
  }

  const originalText = text;
  const cleaned = cleanInput(text);
  const lang = detectLanguage(originalText);

  // Check for special intents first
  if (isUndoRequest(cleaned)) {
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

  if (isQuestion(cleaned)) {
    return parseQuestion(cleaned, lang);
  }

  if (isPaymentIntent(cleaned)) {
    return parsePayment(cleaned, lang);
  }

  // Try to parse as sale/credit
  const saleResult = parseSaleOrCredit(cleaned, lang);

  if (saleResult.confidence > 0.3) {
    return saleResult;
  }

  return createUnknown('Could not understand');
}

/**
 * Parse sale or credit transaction
 */
function parseSaleOrCredit(text, lang) {
  const result = {
    type: 'sale',
    customer: null,
    items: [],
    amount: null,
    lang,
    confidence: 0.5,
    flags: []
  };

  // Extract customer name
  const customerMatch = extractCustomerName(text);
  if (customerMatch) {
    result.customer = customerMatch.name;
    if (customerMatch.isNew) {
      result.flags.push('new_customer');
    }
  }

  // Check if this is a credit transaction
  const isCredit = isCreditIntent(text);
  if (isCredit && result.customer) {
    result.type = 'credit';
    result.confidence = 0.8;
  } else if (isCredit && !result.customer) {
    // Credit mentioned but no customer - lower confidence
    result.confidence = 0.4;
  }

  // Extract items and quantities
  const items = extractItems(text);
  if (items.length > 0) {
    result.items = items;

    // Calculate total amount from items
    let totalAmount = 0;
    for (const item of items) {
      const product = DEFAULT_PRODUCTS[item.product];
      if (product) {
        totalAmount += item.qty * product.sellPrice;
      }
    }
    result.amount = totalAmount;
    result.confidence = Math.max(result.confidence, 0.7);
  }

  // Extract explicit amount if mentioned
  const numbers = extractNumbers(text);
  if (numbers.length > 0) {
    // Look for amount patterns like "450 ka" or "worth 450"
    const amountPattern = /(\d+)\s*(?:ka|rs|rupees|worth|\u20b9)/i;
    const match = text.match(amountPattern);

    if (match) {
      const explicitAmount = parseFloat(match[1]);
      result.amount = explicitAmount;

      // If we have items AND explicit amount, use the amount
      if (items.length > 0) {
        result.confidence = 0.9;
      }
    } else if (items.length === 0 && numbers.length === 1) {
      // Only one number and no items - might be amount
      result.amount = numbers[0];
      result.confidence = 0.6;
    }
  }

  // Validate: must have either items or amount
  if (result.items.length === 0 && !result.amount) {
    result.confidence = 0.2;
  }

  return result;
}

/**
 * Parse payment transaction
 */
function parsePayment(text, lang) {
  const result = {
    type: 'payment',
    customer: null,
    items: [],
    amount: 0,
    lang,
    confidence: 0.7,
    flags: []
  };

  // Extract customer
  const customerMatch = extractCustomerName(text);
  if (customerMatch) {
    result.customer = customerMatch.name;
  }

  // Extract amount
  const numbers = extractNumbers(text);
  if (numbers.length > 0) {
    // Payment usually has one clear amount
    result.amount = numbers[numbers.length - 1]; // Take last number
    result.confidence = 0.9;
  } else {
    result.confidence = 0.4;
  }

  return result;
}

/**
 * Parse question
 */
function parseQuestion(text, lang) {
  const result = {
    type: 'question',
    customer: null,
    items: [],
    amount: 0,
    lang,
    confidence: 0.9,
    flags: []
  };

  // Determine question type
  if (text.includes('profit') || text.includes('munafa')) {
    result.flags.push('profit_question');
  } else if (text.includes('loss') || text.includes('nuksaan') ||
             text.includes('losing money') || text.includes('slowest')) {
    result.flags.push('loss_question');
  } else if (text.includes('today') || text.includes('aaj')) {
    result.flags.push('today_summary');
  } else if (text.includes('stock') || text.includes('inventory')) {
    result.flags.push('stock_question');
  }

  return result;
}

/**
 * Extract customer name from text
 * Simple heuristic: look for common name patterns
 */
function extractCustomerName(text) {
  // Common Indian names (simplified list)
  const commonNames = [
    'ramesh', 'suresh', 'mahesh', 'ganesh', 'rajesh',
    'amit', 'rahul', 'vikram', 'sanjay', 'vijay', 'anil',
    'sunil', 'manoj', 'prakash', 'deepak', 'ashok', 'mohan',
    'sohan', 'rohan', 'mohit', 'rohit', 'kapil', 'arun',
    'varun', 'tarun', 'karun', 'naveen', 'pawan', 'kiran',
    'rameshwari', 'geeta', 'seeta', 'meena', 'reena', 'veena',
    'priya', 'maya', 'kavita', 'anita', 'sunita', 'rita'
  ];

  const words = text.split(/\s+/);

  for (const word of words) {
    const cleanWord = word.toLowerCase().replace(/[^a-z]/g, '');

    // Exact match
    if (commonNames.includes(cleanWord)) {
      return { name: capitalize(cleanWord), isNew: false };
    }

    // Fuzzy match (starts with)
    for (const name of commonNames) {
      if (name.startsWith(cleanWord) && cleanWord.length >= 3) {
        return { name: capitalize(name), isNew: false };
      }
      if (cleanWord.startsWith(name) && name.length >= 3) {
        return { name: capitalize(name), isNew: false };
      }
    }
  }

  // If we see "ke khate mein" or similar without a known name,
  // try to extract what looks like a name
  const khataPattern = /([a-z]+)\s+(?:ke|ki|ka)\s+(?:khate|khata|udhaar)/i;
  const match = text.match(khataPattern);
  if (match) {
    const potentialName = match[1];
    if (potentialName.length >= 3 && potentialName.length <= 15) {
      return { name: capitalize(potentialName), isNew: true };
    }
  }

  return null;
}

/**
 * Extract items from text
 * Pattern: "2 doodh", "1 kilo cheeni", "2L milk"
 */
function extractItems(text) {
  const items = [];
  const words = text.split(/\s+/);

  let i = 0;
  while (i < words.length) {
    const word = words[i];

    // Check if this word is a number
    let qty = null;
    const numValue = parseFloat(word);
    if (!isNaN(numValue)) {
      qty = numValue;
      i++;
    } else {
      // Check for number words
      const wordNum = parseNumberWord(word);
      if (wordNum !== null) {
        qty = wordNum;
        i++;
      } else {
        i++;
        continue;
      }
    }

    // Next word(s) should be unit + product or just product
    if (i < words.length) {
      let unit = null;
      let productName = null;

      // Check if next word is a unit
      const nextWord = words[i].toLowerCase();
      if (['litre', 'liter', 'l', 'kg', 'kilo', 'kilogram', 'packet', 'pkt', 'box'].includes(nextWord)) {
        unit = normalizeUnit(nextWord);
        i++;

        // Now get product name
        if (i < words.length) {
          productName = normalizeProduct(words[i]);
          if (productName) {
            i++;
          }
        }
      } else {
        // No unit, check if it's a product directly
        productName = normalizeProduct(nextWord);
        if (productName) {
          i++;
          // Use default unit for product
          const product = DEFAULT_PRODUCTS[productName];
          if (product) {
            unit = product.unit;
          }
        }
      }

      if (productName && qty > 0) {
        items.push({
          product: productName,
          qty: qty,
          unit: unit || 'piece',
          price: DEFAULT_PRODUCTS[productName]?.sellPrice || 0
        });
      }
    }
  }

  return items;
}

/**
 * Parse single number word
 */
function parseNumberWord(word) {
  const numberWords = {
    'one': 1, 'ek': 1,
    'two': 2, 'do': 2,
    'three': 3, 'teen': 3,
    'four': 4, 'chaar': 4, 'char': 4,
    'five': 5, 'paanch': 5, 'panch': 5,
    'six': 6, 'chhe': 6, 'che': 6,
    'seven': 7, 'saat': 7,
    'eight': 8, 'aath': 8,
    'nine': 9, 'nau': 9,
    'ten': 10, 'das': 10,
    'twenty': 20, 'bees': 20,
    'fifty': 50, 'pachaas': 50,
    'hundred': 100, 'sau': 100,
  };

  return numberWords[word.toLowerCase()] || null;
}

/**
 * Create unknown intent
 */
function createUnknown(reason) {
  return {
    type: 'unknown',
    customer: null,
    items: [],
    amount: 0,
    lang: 'en',
    confidence: 0,
    flags: ['not_understood'],
    reason: reason
  };
}

/**
 * Capitalize first letter
 */
function capitalize(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}
