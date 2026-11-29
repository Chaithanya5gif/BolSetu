#!/usr/bin/env node
// dev/cli.js - Interactive CLI for BolSetu

import readline from 'node:readline';
import { parseInput } from '../engine/parser.js';
import { Ledger } from '../engine/ledger.js';

const ledger = new Ledger();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: '\n🎙️ BolSetu > '
});

console.log('='.repeat(55));
console.log('🎙️  BolSetu - Voice-First Vyapar Ledger Engine');
console.log('='.repeat(55));
console.log('Try typing voice phrases in Hindi, Hinglish, or English:');
console.log('  • "2 doodh 1 kilo cheeni"');
console.log('  • "Ramesh ne 2 doodh udhaar liya"');
console.log('  • "Ramesh ne 50 diya"');
console.log('  • "aaj ka profit"');
console.log('  • "galat entry" (undo)');
console.log('Commands: "stock", "khata", "summary", "loss", "exit"');
console.log('='.repeat(55));

rl.prompt();

rl.on('line', (line) => {
  const text = line.trim();

  if (!text) {
    rl.prompt();
    return;
  }

  if (text.toLowerCase() === 'exit') {
    console.log('Alvida! 👋');
    process.exit(0);
  }

  if (text.toLowerCase() === 'stock') {
    printStock();
    rl.prompt();
    return;
  }

  if (text.toLowerCase() === 'khata') {
    printKhata();
    rl.prompt();
    return;
  }

  if (text.toLowerCase() === 'summary') {
    printSummary();
    rl.prompt();
    return;
  }

  if (text.toLowerCase() === 'loss') {
    const loss = ledger.findMoneyLoss();
    console.log('\n📉 Loss / Low Margin Analysis:');
    console.log(`   Lowest margin: ${loss.lowestMarginProduct || 'None'} (${(loss.lowestMargin * 100).toFixed(1)}%)`);
    console.log(`   Slowest seller: ${loss.slowestSeller || 'None'}`);
    rl.prompt();
    return;
  }

  // Parse voice text
  const intent = parseInput(text);
  console.log(`\n🔍 Parsed Intent: [${intent.type.toUpperCase()}] (Lang: ${intent.lang}, Confidence: ${(intent.confidence * 100).toFixed(0)}%)`);

  // Process transaction
  const result = ledger.addTransaction(intent);

  if (result.success) {
    const tx = result.transaction;
    if (tx.type === 'sale') {
      console.log(`✅ Cash Sale recorded: ₹${tx.amount}`);
      if (tx.items?.length) {
        console.log(`   Items: ${tx.items.map(i => `${i.qty} ${i.unit} ${i.product}`).join(', ')}`);
      }
    } else if (tx.type === 'credit') {
      console.log(`📒 Credit (Udhaar) for ${tx.customer}: ₹${tx.amount}`);
      console.log(`   Current Balance: ₹${ledger.getCustomerBalance(tx.customer)}`);
    } else if (tx.type === 'payment') {
      console.log(`💵 Payment received from ${tx.customer}: ₹${tx.amount}`);
      console.log(`   Remaining Balance: ₹${ledger.getCustomerBalance(tx.customer)}`);
    } else if (tx.type === 'reversal') {
      console.log(`↩️  Reversed last transaction! (Adjusted ₹${tx.amount})`);
    }

    if (result.warnings?.length) {
      console.log(`⚠️  Warnings: ${result.warnings.join('; ')}`);
    }
  } else {
    console.log(`❌ Could not process: ${result.warnings.join('; ') || 'Check input'}`);
  }

  printSummary();
  rl.prompt();
}).on('close', () => {
  console.log('\nExiting BolSetu.');
  process.exit(0);
});

function printStock() {
  console.log('\n📦 Current Inventory Stock:');
  for (const [key, prod] of ledger.products.entries()) {
    console.log(`   • ${prod.name}: ${prod.stock} ${prod.unit} (Cost: ₹${prod.costPrice}, Sell: ₹${prod.sellPrice})`);
  }
}

function printKhata() {
  console.log('\n📖 Customer Khata Balances:');
  if (ledger.customers.size === 0) {
    console.log('   (No customer credit accounts yet)');
    return;
  }
  for (const [name, cust] of ledger.customers.entries()) {
    console.log(`   • ${name}: ₹${cust.balance}`);
  }
}

function printSummary() {
  const p = ledger.getTodayProfit();
  console.log(`📊 Today: Revenue ₹${p.revenue} | Cost ₹${p.costOfGoods} | Profit ₹${p.profit}`);
}
