// tests/engine.test.js - Comprehensive tests matching user specification

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInput } from '../engine/parser.js';
import { Ledger } from '../engine/ledger.js';

test('Test 1: "Ramesh took groceries worth ₹450 on credit" -> ₹450 credit sale, balance ₹450', () => {
  const ledger = new Ledger();
  const intent = parseInput('Ramesh took groceries worth ₹450 on credit');
  
  assert.equal(intent.type, 'credit');
  assert.equal(intent.customer, 'Ramesh');
  assert.equal(intent.amount, 450);

  const res = ledger.addTransaction(intent);
  assert.equal(res.success, true);
  assert.equal(ledger.getCustomerBalance('Ramesh'), 450);
});

test('Test 2: "Ramesh ne 450 ka udhaar liya." (fresh data) -> same as test 1', () => {
  const ledger = new Ledger();
  const intent = parseInput('Ramesh ne 450 ka udhaar liya.');
  
  assert.equal(intent.type, 'credit');
  assert.equal(intent.customer, 'Ramesh');
  assert.equal(intent.amount, 450);

  const res = ledger.addTransaction(intent);
  assert.equal(res.success, true);
  assert.equal(ledger.getCustomerBalance('Ramesh'), 450);
});

test('Test 3: "Sold 2 litres of milk" -> ₹120 sale, milk stock 18', () => {
  const ledger = new Ledger();
  assert.equal(ledger.getProductStock('milk'), 20);

  const intent = parseInput('Sold 2 litres of milk');
  assert.equal(intent.type, 'sale');
  assert.equal(intent.amount, 120);
  assert.equal(intent.items[0].product, 'milk');
  assert.equal(intent.items[0].qty, 2);

  const res = ledger.addTransaction(intent);
  assert.equal(res.success, true);
  assert.equal(ledger.getProductStock('milk'), 18);
});

test('Test 4: "Ramesh paid ₹200" -> balance ₹250 (from ₹450)', () => {
  const ledger = new Ledger();
  ledger.addTransaction(parseInput('Ramesh took groceries worth ₹450 on credit'));
  assert.equal(ledger.getCustomerBalance('Ramesh'), 450);

  const intent = parseInput('Ramesh paid ₹200');
  assert.equal(intent.type, 'payment');
  assert.equal(intent.customer, 'Ramesh');
  assert.equal(intent.amount, 200);

  const res = ledger.addTransaction(intent);
  assert.equal(res.success, true);
  assert.equal(ledger.getCustomerBalance('Ramesh'), 250);
});

test('Test 5: "2 दूध, 1 kilo cheeni" -> one ₹165 bill, milk 18, sugar 9', () => {
  const ledger = new Ledger();
  assert.equal(ledger.getProductStock('milk'), 20);
  assert.equal(ledger.getProductStock('sugar'), 10);

  const intent = parseInput('2 दूध, 1 kilo cheeni');
  assert.equal(intent.type, 'sale');
  assert.equal(intent.amount, 165);
  assert.equal(intent.items.length, 2);

  const res = ledger.addTransaction(intent);
  assert.equal(res.success, true);
  assert.equal(ledger.getProductStock('milk'), 18);
  assert.equal(ledger.getProductStock('sugar'), 9);
});

test('Test 6: "galat" -> bill reversed, stock restored', () => {
  const ledger = new Ledger();
  ledger.addTransaction(parseInput('2 दूध, 1 kilo cheeni'));
  assert.equal(ledger.getProductStock('milk'), 18);
  assert.equal(ledger.getProductStock('sugar'), 9);

  const undoIntent = parseInput('galat');
  assert.equal(undoIntent.type, 'undo');

  const res = ledger.addTransaction(undoIntent);
  assert.equal(res.success, true);
  assert.equal(res.transaction.type, 'reversal');
  assert.equal(ledger.getProductStock('milk'), 20);
  assert.equal(ledger.getProductStock('sugar'), 10);
});

test('Test 7: "What is my profit today?" -> exact ledger number', () => {
  const ledger = new Ledger();
  // Milk: sell 60, cost 50 -> profit 10 per litre * 2 = 20
  ledger.addTransaction(parseInput('Sold 2 litres of milk'));
  
  const questionIntent = parseInput('What is my profit today?');
  assert.equal(questionIntent.type, 'question');

  const ans = ledger.addTransaction(questionIntent);
  assert.equal(ans.success, true);
  assert.equal(ans.data.profit, 20);
});

test('Test 8: "Where am I losing money?" -> correct product', () => {
  const ledger = new Ledger();
  // Milk margin: (60-50)/60 = 16.7%
  // Sugar margin: (45-40)/45 = 11.1% (lowest margin!)
  // Rice margin: (55-48)/55 = 12.7%
  // Biscuit margin: (10-8)/10 = 20%
  const questionIntent = parseInput('Where am I losing money?');
  assert.equal(questionIntent.type, 'question');

  const ans = ledger.addTransaction(questionIntent);
  assert.equal(ans.success, true);
  assert.equal(ans.data.lowestMarginProduct, 'Sugar');
});

test('Test 9: "blah blah" -> "I didn\'t understand" message', () => {
  const intent = parseInput('blah blah');
  assert.equal(intent.type, 'unknown');
  assert.equal(intent.confidence, 0);
  assert.ok(intent.message.includes("I didn't understand"));

  const ledger = new Ledger();
  const res = ledger.addTransaction(intent);
  assert.equal(res.success, false);
  assert.ok(res.spokenText.includes("I didn't understand"));
});

test('Test 10: Store reload: save 2 transactions, rebuild store from dump, assert balances re-derive', () => {
  const ledger1 = new Ledger();
  ledger1.addTransaction(parseInput('Ramesh ne 450 ka udhaar liya'));
  ledger1.addTransaction(parseInput('Sold 2 litres of milk'));

  assert.equal(ledger1.getCustomerBalance('Ramesh'), 450);
  assert.equal(ledger1.getProductStock('milk'), 18);

  const dump = ledger1.exportTransactions();
  assert.equal(dump.length, 2);

  // Fresh ledger simulating fresh browser session reload
  const ledger2 = new Ledger();
  ledger2.rebuildFromTransactions(dump);

  assert.equal(ledger2.getCustomerBalance('Ramesh'), 450);
  assert.equal(ledger2.getProductStock('milk'), 18);
  assert.equal(ledger2.getTodayProfit().profit, ledger1.getTodayProfit().profit);
});
