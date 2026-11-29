import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInput } from '../engine/parser.js';

test('parseInput parses sale with items', () => {
  const res = parseInput('2 doodh 1 kilo cheeni');
  assert.equal(res.type, 'sale');
  assert.equal(res.items.length, 2);
  assert.equal(res.items[0].product, 'milk');
  assert.equal(res.items[0].qty, 2);
  assert.equal(res.items[1].product, 'sugar');
  assert.equal(res.items[1].qty, 1);
  assert.equal(res.amount, 165);
});

test('parseInput parses credit transaction with customer', () => {
  const res = parseInput('Ramesh ne 2 doodh udhaar liya');
  assert.equal(res.type, 'credit');
  assert.equal(res.customer, 'Ramesh');
  assert.equal(res.items[0].product, 'milk');
  assert.equal(res.amount, 120);
});

test('parseInput parses payment transaction', () => {
  const res = parseInput('Suresh ne 500 diya');
  assert.equal(res.type, 'payment');
  assert.equal(res.customer, 'Suresh');
  assert.equal(res.amount, 500);
});

test('parseInput parses undo and question intents', () => {
  assert.equal(parseInput('galat entry').type, 'undo');
  const q = parseInput('aaj ka profit kitna hai');
  assert.equal(q.type, 'question');
  assert.ok(q.flags.includes('profit_question'));
});

test('parseInput returns unknown for empty input', () => {
  const res = parseInput('   ');
  assert.equal(res.type, 'unknown');
});
