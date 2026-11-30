import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger } from '../engine/ledger.js';
import { parseInput } from '../engine/parser.js';

test('Ledger adds sale transaction and updates product stock', () => {
  const ledger = new Ledger();
  const intent = parseInput('2 doodh 1 kilo cheeni');
  const res = ledger.addTransaction(intent);

  assert.equal(res.success, true);
  assert.equal(res.transaction.amount, 165);
  assert.equal(ledger.getProductStock('milk'), 18);
  assert.equal(ledger.getProductStock('sugar'), 9);
});

test('Ledger adds credit transaction and creates customer balance', () => {
  const ledger = new Ledger();
  const intent = parseInput('Ramesh ne 2 doodh udhaar liya');
  const res = ledger.addTransaction(intent);

  assert.equal(res.success, true);
  assert.equal(ledger.getCustomerBalance('Ramesh'), 120);
});

test('Ledger adds payment and reduces customer balance', () => {
  const ledger = new Ledger();
  ledger.addTransaction(parseInput('Ramesh ne 500 ka udhaar liya'));
  assert.equal(ledger.getCustomerBalance('Ramesh'), 500);

  const res = ledger.addTransaction(parseInput('Ramesh ne 200 diya'));
  assert.equal(res.success, true);
  assert.equal(ledger.getCustomerBalance('Ramesh'), 300);
});

test('Ledger undo creates reversal transaction and reverses stock changes', () => {
  const ledger = new Ledger();
  ledger.addTransaction(parseInput('2 doodh'));
  assert.equal(ledger.getProductStock('milk'), 18);

  const undoIntent = parseInput('galat entry');
  const res = ledger.addTransaction(undoIntent);
  assert.equal(res.success, true);
  assert.equal(res.transaction.type, 'reversal');
  assert.equal(ledger.getProductStock('milk'), 20);
});

test('Ledger calculates profit and finds money loss metrics', () => {
  const ledger = new Ledger();
  ledger.addTransaction(parseInput('2 doodh')); // Milk revenue: 120, cost: 100 => profit 20
  const profit = ledger.getTodayProfit();
  assert.equal(profit.profit, 20);

  const lossAnalysis = ledger.findMoneyLoss();
  assert.ok(lossAnalysis.lowestMarginProduct !== null);
});
