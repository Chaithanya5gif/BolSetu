// engine/ledger.js - Core business logic: append-only ledger, derived state, undo reversal, profit & loss

import { DEFAULT_PRODUCTS } from './dictionary.js';

export class Ledger {
  constructor(initialProducts = DEFAULT_PRODUCTS) {
    this.initialProducts = initialProducts;
    this.transactions = [];
    this.customers = new Map();
    this.products = new Map();
    this.checkLater = [];

    this._initializeProducts();
  }

  _initializeProducts() {
    this.products.clear();
    for (const [key, p] of Object.entries(this.initialProducts)) {
      this.products.set(key, {
        name: p.name,
        sellPrice: p.sellPrice,
        costPrice: p.costPrice,
        unit: p.unit,
        stock: p.stock,
        unitsSold: 0
      });
    }
  }

  /**
   * Add a transaction from parsed intent
   * Returns: { success, transaction, warnings, flags, spokenText, cardTitle }
   */
  addTransaction(intent) {
    const result = {
      success: false,
      transaction: null,
      warnings: [],
      flags: [...(intent.flags || [])],
      spokenText: '',
      cardTitle: ''
    };

    if (!intent) {
      result.warnings.push('Invalid intent');
      return result;
    }

    try {
      if (intent.type === 'undo') {
        return this.createReversal();
      }

      if (intent.type === 'question') {
        return this.handleQuestion(intent);
      }

      if (intent.type === 'unknown') {
        result.warnings.push(intent.message || "I didn't understand. Please say it like: 2 doodh");
        result.flags.push('not_understood');
        result.spokenText = intent.message || "I didn't understand. Please say it like: 2 doodh";
        return result;
      }

      let tx = null;
      if (intent.type === 'sale') {
        tx = this._buildSale(intent);
      } else if (intent.type === 'credit') {
        tx = this._buildCredit(intent);
      } else if (intent.type === 'payment') {
        tx = this._buildPayment(intent);
      } else {
        result.warnings.push(`Unsupported type: ${intent.type}`);
        return result;
      }

      // Check for warnings and flags
      const validation = this.validateTransaction(tx);
      if (validation.warnings.length > 0) {
        result.warnings.push(...validation.warnings);
        result.flags.push('check_later');
        tx.flags = Array.from(new Set([...tx.flags, 'check_later', ...validation.flags]));
        this.checkLater.push({
          transaction: tx,
          reasons: validation.warnings,
          timestamp: tx.timestamp
        });
      }

      // Apply to append-only log and state
      this.applyTransaction(tx);

      result.success = true;
      result.transaction = tx;
      result.flags = Array.from(new Set([...result.flags, ...tx.flags]));

      // Speech audio: speaks only the total
      if (tx.amount) {
        result.spokenText = `₹${tx.amount}`;
      } else {
        result.spokenText = 'Done';
      }

      // Card title
      result.cardTitle = this._formatCardTitle(tx);

      return result;

    } catch (err) {
      result.warnings.push(err.message);
      return result;
    }
  }

  _buildSale(intent) {
    const items = (intent.items || []).map(it => ({ ...it }));
    let calculated = 0;
    let profit = 0;

    for (const it of items) {
      const p = this.products.get(it.product);
      const sellPrice = it.price || (p ? p.sellPrice : 0);
      const costPrice = p ? p.costPrice : 0;
      calculated += sellPrice * it.qty;
      // Generic "groceries" items have no real cost basis (the catalog
      // placeholder's costPrice is just 0) — counting the full amount as
      // profit would wildly overstate margins, so treat it as unknown (0)
      // rather than assuming a 100% margin.
      if (it.product !== 'groceries') {
        profit += (sellPrice - costPrice) * it.qty;
      }
    }

    const amount = intent.amount !== null && intent.amount !== undefined ? intent.amount : calculated;

    return {
      id: this.generateId(),
      type: 'sale',
      timestamp: Date.now(),
      customer: intent.customer || null,
      items,
      amount,
      profit,
      flags: [...(intent.flags || [])]
    };
  }

  _buildCredit(intent) {
    const items = (intent.items || []).map(it => ({ ...it }));
    let calculated = 0;
    let profit = 0;

    for (const it of items) {
      const p = this.products.get(it.product);
      const sellPrice = it.price || (p ? p.sellPrice : 0);
      const costPrice = p ? p.costPrice : 0;
      calculated += sellPrice * it.qty;
      // See _buildSale: don't fabricate a 100% margin for generic entries.
      if (it.product !== 'groceries') {
        profit += (sellPrice - costPrice) * it.qty;
      }
    }

    const amount = intent.amount !== null && intent.amount !== undefined ? intent.amount : calculated;

    return {
      id: this.generateId(),
      type: 'credit',
      timestamp: Date.now(),
      customer: intent.customer || 'Unknown Customer',
      items,
      amount,
      profit,
      flags: [...(intent.flags || []), 'credit']
    };
  }

  _buildPayment(intent) {
    return {
      id: this.generateId(),
      type: 'payment',
      timestamp: Date.now(),
      customer: intent.customer || 'Unknown Customer',
      items: [],
      amount: intent.amount || 0,
      profit: 0,
      flags: [...(intent.flags || [])]
    };
  }

  createReversal() {
    // Find last non-reversal transaction that has not already been reversed
    const reversedIds = new Set(
      this.transactions
        .filter(t => t.type === 'reversal')
        .map(t => t.originalTransactionId)
    );

    let target = null;
    for (let i = this.transactions.length - 1; i >= 0; i--) {
      const candidate = this.transactions[i];
      if (candidate.type !== 'reversal' && !reversedIds.has(candidate.id)) {
        target = candidate;
        break;
      }
    }

    if (!target) {
      return {
        success: false,
        warnings: ['No transaction to undo'],
        flags: [],
        spokenText: 'Nothing to undo',
        cardTitle: 'Nothing to undo'
      };
    }

    const reversalTx = {
      id: this.generateId(),
      type: 'reversal',
      timestamp: Date.now(),
      originalTransactionId: target.id,
      customer: target.customer,
      items: (target.items || []).map(it => ({
        ...it,
        qty: -it.qty
      })),
      amount: -(target.amount || 0),
      profit: -(target.profit || 0),
      flags: ['reversal', 'undo']
    };

    this.applyTransaction(reversalTx);

    return {
      success: true,
      transaction: reversalTx,
      reversedTarget: target,
      warnings: [],
      flags: ['reversal'],
      spokenText: 'Entry reversed',
      cardTitle: `↩️ Reversed: ${target.type.toUpperCase()} ₹${target.amount}`
    };
  }

  validateTransaction(tx) {
    const warnings = [];
    const flags = [];

    // Negative stock check
    if (tx.items) {
      for (const it of tx.items) {
        const prod = this.products.get(it.product);
        if (prod && it.product !== 'groceries' && prod.stock - it.qty < 0) {
          warnings.push(`Low stock warning: ${prod.name} will be ${prod.stock - it.qty} (negative stock)`);
          flags.push('negative_stock');
        }
      }
    }

    // Overpayment check
    if (tx.type === 'payment' && tx.customer) {
      const cust = this.customers.get(tx.customer);
      const currentBalance = cust ? cust.balance : 0;
      if (tx.amount > currentBalance) {
        warnings.push(`Payment warning: ₹${tx.amount} exceeds customer balance ₹${currentBalance}`);
        flags.push('overpayment');
      }
    }

    return { warnings, flags };
  }

  applyTransaction(tx) {
    this.transactions.push(tx);

    if (tx.type === 'sale') {
      this._applyStock(tx.items, 1);
    } else if (tx.type === 'credit') {
      this._applyStock(tx.items, 1);
      this._updateCustomerBalance(tx.customer, tx.amount);
    } else if (tx.type === 'payment') {
      this._updateCustomerBalance(tx.customer, -tx.amount);
    } else if (tx.type === 'reversal') {
      // Reversal has items with negative qty, so adding them restores stock
      if (tx.items) {
        for (const it of tx.items) {
          const prod = this.products.get(it.product);
          if (prod && it.product !== 'groceries') {
            prod.stock -= it.qty; // -(-qty) = +qty
            prod.unitsSold = Math.max(0, prod.unitsSold + it.qty);
          }
        }
      }
      // Reversal has negative amount
      const orig = this.transactions.find(t => t.id === tx.originalTransactionId);
      if (orig && (orig.type === 'credit' || orig.type === 'payment')) {
        if (orig.type === 'credit') {
          this._updateCustomerBalance(tx.customer, tx.amount); // negative amount reduces balance
        } else if (orig.type === 'payment') {
          this._updateCustomerBalance(tx.customer, -tx.amount); // negative (-(-amount)) increases balance
        }
      }
    }
  }

  _applyStock(items, sign = 1) {
    if (!items) return;
    for (const it of items) {
      const prod = this.products.get(it.product);
      if (prod && it.product !== 'groceries') {
        prod.stock -= (it.qty * sign);
        prod.unitsSold += (it.qty * sign);
      }
    }
  }

  _updateCustomerBalance(name, delta) {
    if (!name) return;
    if (!this.customers.has(name)) {
      this.customers.set(name, {
        name,
        balance: 0,
        createdAt: Date.now()
      });
    }
    const c = this.customers.get(name);
    c.balance += delta;
  }

  handleQuestion(intent) {
    const qType = intent.questionType || 'summary';

    if (qType === 'profit') {
      const today = this.getTodayProfit();
      return {
        success: true,
        type: 'question_answer',
        data: today,
        spokenText: `Today's profit is ₹${today.profit}`,
        cardTitle: `📊 Today's Profit: ₹${today.profit} (Revenue ₹${today.revenue})`
      };
    }

    if (qType === 'loss') {
      const loss = this.findMoneyLoss();
      const product = loss.lowestMarginProduct || loss.slowestSeller || 'None';
      const text = `Lowest margin product is ${product}`;
      return {
        success: true,
        type: 'question_answer',
        data: loss,
        spokenText: text,
        cardTitle: `📉 Losing money / Lowest margin: ${product}`
      };
    }

    if (qType === 'stock') {
      const stocks = this.getAllStock();
      return {
        success: true,
        type: 'question_answer',
        data: stocks,
        spokenText: 'Stock details updated',
        cardTitle: `📦 Stock checked (${stocks.length} items)`
      };
    }

    const summary = this.getTodayProfit();
    return {
      success: true,
      type: 'question_answer',
      data: summary,
      spokenText: `Today's sales ₹${summary.revenue}, profit ₹${summary.profit}`,
      cardTitle: `Today: Sales ₹${summary.revenue} | Profit ₹${summary.profit}`
    };
  }

  _formatCardTitle(tx) {
    if (tx.type === 'sale') {
      const itemsStr = tx.items.map(it => `${this.products.get(it.product)?.name || it.product} ${it.qty}${it.unit}`).join(' + ');
      return `✓ ${itemsStr || 'Sale'} = ₹${tx.amount}`;
    }
    if (tx.type === 'credit') {
      return `✓ Credit: ${tx.customer} = ₹${tx.amount}`;
    }
    if (tx.type === 'payment') {
      return `✓ Payment: ${tx.customer} paid ₹${tx.amount}`;
    }
    return `Transaction ₹${tx.amount}`;
  }

  /**
   * Re-derive entire state from an append-only array of transactions
   */
  rebuildFromTransactions(transactionsList = []) {
    this._initializeProducts();
    this.customers.clear();
    this.transactions = [];
    this.checkLater = [];

    for (const tx of transactionsList) {
      this.applyTransaction(tx);
    }
  }

  getTodayProfit() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = today.getTime();
    const end = start + 86400000;

    let revenue = 0;
    let costOfGoods = 0;
    let profit = 0;

    for (const tx of this.transactions) {
      if (tx.timestamp >= start && tx.timestamp <= end) {
        if (tx.type === 'sale' || tx.type === 'credit') {
          revenue += (tx.amount || 0);
          profit += (tx.profit || 0);
          costOfGoods += ((tx.amount || 0) - (tx.profit || 0));
        } else if (tx.type === 'reversal') {
          revenue += (tx.amount || 0); // amount is negative
          profit += (tx.profit || 0);   // profit is negative
        }
      }
    }

    return { revenue, costOfGoods, profit };
  }

  findMoneyLoss() {
    const productStats = new Map();

    for (const [key, p] of this.products.entries()) {
      if (key === 'groceries') continue;
      productStats.set(key, {
        name: p.name,
        totalSold: 0,
        revenue: 0,
        cost: 0,
        margin: p.sellPrice > 0 ? (p.sellPrice - p.costPrice) / p.sellPrice : 0
      });
    }

    for (const tx of this.transactions) {
      if ((tx.type === 'sale' || tx.type === 'credit') && tx.items) {
        for (const it of tx.items) {
          const stats = productStats.get(it.product);
          if (stats) {
            stats.totalSold += it.qty;
            stats.revenue += it.qty * (it.price || 0);
          }
        }
      }
    }

    let lowestMarginProduct = null;
    let lowestMargin = Infinity;

    for (const [key, stats] of productStats.entries()) {
      if (stats.margin < lowestMargin) {
        lowestMargin = stats.margin;
        lowestMarginProduct = stats.name;
      }
    }

    // Slowest seller (least sold)
    let slowestSeller = null;
    let minSold = Infinity;

    for (const [key, stats] of productStats.entries()) {
      if (stats.totalSold < minSold) {
        minSold = stats.totalSold;
        slowestSeller = stats.name;
      }
    }

    return {
      lowestMarginProduct,
      lowestMargin,
      slowestSeller
    };
  }

  getCustomerBalance(name) {
    const c = this.customers.get(name);
    return c ? c.balance : 0;
  }

  getProductStock(productKey) {
    const p = this.products.get(productKey);
    return p ? p.stock : 0;
  }

  getAllStock() {
    return Array.from(this.products.entries()).map(([key, p]) => ({
      key,
      name: p.name,
      stock: p.stock,
      unit: p.unit,
      costPrice: p.costPrice,
      sellPrice: p.sellPrice,
      unitsSold: p.unitsSold
    }));
  }

  getAllCustomers() {
    return Array.from(this.customers.values());
  }

  getRecentTransactions(limit = 5) {
    return this.transactions.slice(-limit).reverse();
  }

  generateId() {
    return 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
  }

  exportTransactions() {
    return [...this.transactions];
  }
}
