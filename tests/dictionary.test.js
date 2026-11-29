import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeText,
  transliterateDevanagari,
  cleanInput,
  parseNumberWords,
  extractNumbers,
  detectLanguage,
  normalizeUnit,
  normalizeProduct,
  isCreditIntent,
  isPaymentIntent,
  isUndoRequest,
  isQuestion,
} from '../engine/dictionary.js';

test('normalizeProduct maps Hindi, Hinglish, and English synonyms', () => {
  assert.equal(normalizeProduct('doodh'), 'milk');
  assert.equal(normalizeProduct('दूध'), 'milk');
  assert.equal(normalizeProduct('cheeni'), 'sugar');
  assert.equal(normalizeProduct('chawal'), 'rice');
  assert.equal(normalizeProduct('cookies'), 'biscuit');
  assert.equal(normalizeProduct('unknown'), null);
});

test('parseNumberWords handles Hindi number phrases', () => {
  assert.equal(parseNumberWords('dhai sau'), 250);
  assert.equal(parseNumberWords('saade chaar sau'), 450);
  assert.equal(parseNumberWords('do hazaar'), 2000);
  assert.equal(parseNumberWords('₹150'), 150);
  assert.equal(parseNumberWords('no number here'), null);
});

test('extractNumbers extracts digits and word numbers', () => {
  assert.deepEqual(extractNumbers('250 rupees'), [250]);
  assert.deepEqual(extractNumbers('dhai sau'), [250]);
});

test('intent detection functions identify credit, payment, undo, and questions', () => {
  assert.equal(isCreditIntent('Ramesh ne 200 ka udhaar liya'), true);
  assert.equal(isCreditIntent('उधार लिखो'), true);
  assert.equal(isPaymentIntent('Ramesh ne 500 diya'), true);
  assert.equal(isPaymentIntent('जमा किया'), true);
  assert.equal(isUndoRequest('galat entry ho gayi'), true);
  assert.equal(isQuestion('aaj ka profit kitna hai'), true);
});

test('text cleaning, transliteration, unit normalization, and language detection', () => {
  assert.equal(normalizeText('₹500, Rs. 200!'), '500 200');
  assert.equal(transliterateDevanagari('दूध'), 'doodh');
  assert.equal(cleanInput('दूध ₹60!'), 'doodh 60');
  assert.equal(normalizeUnit('kilo'), 'kg');
  assert.equal(normalizeUnit('liter'), 'litre');
  assert.equal(detectLanguage('दूध'), 'hi');
  assert.equal(detectLanguage('Ramesh ne doodh liya'), 'hinglish');
  assert.equal(detectLanguage('Sold 2 milk'), 'en');
});
