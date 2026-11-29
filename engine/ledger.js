// engine/ledger.js - Core business logic: transactions, khata, stock, profit

import { DEFAULT_PRODUCTS } from './dictionary.js';

export class Ledger {
  constructor(initialProducts = DEFAULT_PRODUCTS) {
    this.transactions = [];
    this.customers = new Map();
    this.products = {};
    
    // Deep clone initial products catalog
    for (const [key, prod] of Object.entries(initialProducts)) {
      this.products[key] = {
        name: prod.name,
        sellPrice: prod.sellPrice,
        costPrice: prod.costPrice,
        unit: prod.unit,
        stock: prod.stock,
        unitsSold: 0
      };
    }
  }

  /**
   * Process a parsed transaction intent
   * @param {Object} intent Parsed intent from parser.js
   * @returns {Object} Result of transaction execution
   */
  process(intent) {
    if (!intent) {
      throw new Error('Invalid intent');
    }

    switch (intent.type) {
      case 'sale':
        return this.recordSale(intent);
      case 'credit':
        return this.recordCredit(intent);
      case 'payment':
        return this.recordPayment(intent);
      case 'undo':
        return this.undoLast();
      case 'question':
        return this.answerQuestion(intent);
      default:
        return {
          success: false,
          message: 'Unknown transaction type',
          type: intent.type
        };
    }
  }

  /**
   * Record a cash sale
   */
  recordSale(intent) {
    const timestamp = new Date();
    const items = intent.items || [];
    let calculatedAmount = 0;
    let profit = 0;

    // Deduct stock and calculate item totals
    for (const item of items) {
      const prod = this.products[item.product];
      const sellPrice = item.price || (prod ? prod.sellPrice : 0);
      const costPrice = prod ? prod.costPrice : 0;
      
      calculatedAmount += sellPrice * item.qty;
      profit += (sellPrice - costPrice) * item.qty;

      if (prod) {
        prod.stock -= item.qty;
        prod.unitsSold += item.qty;
      }
    }

    const finalAmount = intent.amount !== null && intent.amount !== undefined ? intent.amount : calculatedAmount;

    const tx = {
      id: this._generateId(),
      type: 'sale',
      timestamp,
      customer: intent.customer || null,
      items,
      amount: finalAmount,
      profit,
      reverted: false
    };

    this.transactions.push(tx);

    return {
      success: true,
      transaction: tx,
      message: `Sale recorded: ₹${finalAmount}`
    };
  }

  /**
   * Record a credit transaction (udhaar)
   */
  recordCredit(intent) {
    const customerName = intent.customer;
    if (!customerName) {
      return {
        success: false,
        message: 'Customer name is required for credit transactions'
      };
    }

    const timestamp = new Date();
    const items = intent.items || [];
    let calculatedAmount = 0;
    let profit = 0;

    for (const item of items) {
      const prod = this.products[item.product];
      const sellPrice = item.price || (prod ? prod.sellPrice : 0);
      const costPrice = prod ? prod.costPrice : 0;

      calculatedAmount += sellPrice * item.qty;
      profit += (sellPrice - costPrice) * item.qty;

      if (prod) {
        prod.stock -= item.qty;
        prod.unitsSold += item.qty;
      }
    }

    const finalAmount = intent.amount !== null && intent.amount !== undefined ? intent.amount : calculatedAmount;

    // Update customer khata
    const customer = this._getOrCreateCustomer(customerName);
    customer.balance += finalAmount; // Amount customer owes

    const tx = {
      id: this._generateId(),
      type: 'credit',
      timestamp,
      customer: customerName,
      items,
      amount: finalAmount,
      profit,
      reverted: false
    };

    customer.history.push(tx);
    this.transactions.push(tx);

    return {
      success: true,
      transaction: tx,
      customerBalance: customer.balance,
      message: `Credit recorded for ${customerName}: ₹${finalAmount}. Total balance: ₹${customer.balance}`
    };
  }

  /**
   * Record a debt repayment by a customer
   */
  recordPayment(intent) {
    const customerName = intent.customer;
    const amount = intent.amount || 0;

    if (!customerName) {
      return {
        success: false,
        message: 'Customer name is required for payment'
      };
    }

    const customer = this._getOrCreateCustomer(customerName);
    customer.balance -= amount;

    const tx = {
      id: this._generateId(),
      type: 'payment',
      timestamp: new Date(),
      customer: customerName,
      amount,
      profit: 0,
      reverted: false
    };

    customer.history.push(tx);
    this.transactions.push(tx);

    return {
      success: true,
      transaction: tx,
      customerBalance: customer.balance,
      message: `Payment of ₹${amount} received from ${customerName}. Remaining balance: ₹${customer.balance}`
    };
  }

  /**
   * Undo last non-reverted transaction
   */
  undoLast() {
    for (let i = this.transactions.length - 1; i >= 0; i--) {
      const tx = this.transactions[i];
      if (!tx.reverted) {
        tx.reverted = true;

        // Rollback stock
        if (tx.items && tx.items.length > 0) {
          for (const item of tx.items) {
            const prod = this.products[item.product];
            if (prod) {
              prod.stock += item.qty;
              prod.unitsSold = Math.max(0, prod.unitsSold - item.qty);
            }
          }
        }

        // Rollback customer balance
        if (tx.customer) {
          const cust = this.customers.get(tx.customer);
          if (cust) {
            if (tx.type === 'credit') {
              cust.balance -= tx.amount;
            } else if (tx.type === 'payment') {
              cust.balance += tx.amount;
            }
          }
        }

        return {
          success: true,
          revertedTransaction: tx,
          message: `Reverted transaction ${tx.id} (${tx.type} ₹${tx.amount})`
        };
      }
    }

    return {
      success: false,
      message: 'No transactions to undo'
    };
  }

  /**
   * Answers a business question
   */
  answerQuestion(intent) {
    const flags = intent.flags || [];

    if (flags.includes('profit_question')) {
      const profitData = this.getProfitSummary();
      return {
        success: true,
        type: 'profit_answer',
        data: profitData,
        message: `Total profit is ₹${profitData.totalProfit} on revenue of ₹${profitData.totalRevenue}`
      };
    }

    if (flags.includes('loss_question')) {
      const slow = this.getSlowestSeller();
      return {
        success: true,
        type: 'loss_answer',
        slowestSeller: slow,
        message: slow ? `Slowest seller is ${slow.name} (${slow.unitsSold} sold)` : 'No sales recorded yet'
      };
    }

    if (flags.includes('stock_question')) {
      const stock = this.getStockList();
      return {
        success: true,
        type: 'stock_answer',
        stock,
        message: `Current stock: ${stock.map(s => `${s.name}: ${s.stock} ${s.unit}`).join(', ')}`
      };
    }

    // Default today's summary
    const summary = this.getTodaySummary();
    return {
      success: true,
      type: 'summary_answer',
      summary,
      message: `Today: ₹${summary.totalSales} sales, ₹${summary.totalCredit} credit, ₹${summary.totalPayments} collected. Profit: ₹${summary.totalProfit}`
    };
  }

  /**
   * Customer khata details
   */
  getCustomerBalance(customerName) {
    const cust = this.customers.get(customerName);
    return cust ? cust.balance : 0;
  }

  getCustomerHistory(customerName) {
    const cust = this.customers.get(customerName);
    return cust ? cust.history : [];
  }

  getAllCustomers() {
    const list = [];
    for (const [name, data] of this.customers.entries()) {
      list.push({
        name,
        balance: data.balance,
        transactionsCount: data.history.length
      });
    }
    return list;
  }

  /**
   * Inventory helpers
   */
  getStock(productKey) {
    return this.products[productKey] || null;
  }

  getStockList() {
    return Object.entries(this.products).map(([key, p]) => ({
      key,
      name: p.name,
      stock: p.stock,
      unit: p.unit,
      unitsSold: p.unitsSold,
      sellPrice: p.sellPrice
    }));
  }

  getSlowestSeller() {
    const items = Object.values(this.products);
    if (items.length === 0) return null;
    return items.reduce((slowest, cur) => (cur.unitsSold < slowest.unitsSold ? cur : slowest), items[0]);
  }

  getTopSeller() {
    const items = Object.values(this.products);
    if (items.length === 0) return null;
    return items.reduce((top, cur) => (cur.unitsSold > top.unitsSold ? cur : top), items[0]);
  }

  /**
   * Profit & Sales summaries
   */
  getProfitSummary() {
    let totalRevenue = 0;
    let totalProfit = 0;

    for (const tx of this.transactions) {
      if (!tx.reverted && (tx.type === 'sale' || tx.type === 'credit')) {
        totalRevenue += tx.amount;
        totalProfit += tx.profit || 0;
      }
    }

    return { totalRevenue, totalProfit };
  }

  getTodaySummary() {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    let totalSales = 0;
    let totalCredit = 0;
    let totalPayments = 0;
    let totalProfit = 0;
    let txCount = 0;

    for (const tx of this.transactions) {
      if (tx.reverted) continue;
      const txTime = new Date(tx.timestamp).getTime();
      if (txTime >= startOfDay) {
        txCount++;
        if (tx.type === 'sale') totalSales += tx.amount;
        if (tx.type === 'credit') totalCredit += tx.amount;
        if (tx.type === 'payment') totalPayments += tx.amount;
        totalProfit += tx.profit || 0;
      }
    }

    return {
      totalSales,
      totalCredit,
      totalPayments,
      totalProfit,
      transactionCount: txCount
    };
  }

  /**
   * Export / Import ledger state
   */
  exportState() {
    return {
      transactions: this.transactions,
      customers: Array.from(this.customers.entries()),
      products: this.products
    };
  }

  loadState(state) {
    if (!state) return;
    this.transactions = state.transactions || [];
    this.customers = new Map(state.customers || []);
    this.products = state.products || this.products;
  }

  _getOrCreateCustomer(name) {
    if (!this.customers.has(name)) {
      this.customers.set(name, {
        name,
        balance: 0,
        history: []
      });
    }
    return this.customers.get(name);
  }

  _generateId() {
    return 'tx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
  }
}
