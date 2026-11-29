import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger } from '../engine/ledger.js';
import { parseInput } from '../engine/parser.js';

test('Ledger processes cash sales and updates stock and profit', () => {
  const ledger = new Ledger();
  const intent = parseInput('2 doodh 1 kilo cheeni');
  const res = ledger.process(intent);

  assert.equal(res.success, true);
  assert.equal(res.transaction.amount, 165);
  // Milk: (60-50)*2 = 20, Sugar: (45-40)*1 = 5 => 25 profit
  assert.equal(res.transaction.profit, 25);
  
  const milk = ledger.getStock('milk');
  assert.equal(milk.stock, 18); // 20 - 2
  assert.equal(milk.unitsSold, 2);
});

test('Ledger records credit and updates customer khata', () => {
  const ledger = new Ledger();
  const intent = parseInput('Ramesh ne 2 doodh udhaar liya');
  const res = ledger.process(intent);

  assert.equal(res.success, true);
  assert.equal(res.customerBalance, 120);
  assert.equal(ledger.getCustomerBalance('Ramesh'), 120);
});

test('Ledger records customer payment and reduces balance', () => {
  const ledger = new Ledger();
  ledger.process(parseInput('Ramesh ne 500 ka udhaar liya'));
  assert.equal(ledger.getCustomerBalance('Ramesh'), 500);

  const payRes = ledger.process(parseInput('Ramesh ne 200 diya'));
  assert.equal(payRes.success, true);
  assert.equal(ledger.getCustomerBalance('Ramesh'), 300);
});

test('Ledger undo rolls back transactions and inventory', () => {
  const ledger = new Ledger();
  ledger.process(parseInput('2 doodh'));
  assert.equal(ledger.getStock('milk').stock, 18);

  const undoRes = ledger.process(parseInput('galat entry'));
  assert.equal(undoRes.success, true);
  assert.equal(ledger.getStock('milk').stock, 20);
});

test('Ledger answers profit and stock queries', () => {
  const ledger = new Ledger();
  ledger.process(parseInput('2 doodh'));
  const qProfit = ledger.process(parseInput('aaj ka profit kitna hai'));
  assert.equal(qProfit.success, true);
  assert.equal(qProfit.data.totalProfit, 20);

  const qStock = ledger.process(parseInput('stock kitna hai'));
  assert.equal(qStock.success, true);
  assert.ok(qStock.stock.length > 0);
});
