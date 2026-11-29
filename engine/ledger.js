// engine/ledger.js - Core business logic: transactions, balances, stock, profit

import { DEFAULT_PRODUCTS } from './dictionary.js';

/**
 * Ledger class - manages all financial operations
 * Append-only transaction log with derived state
 */
export class Ledger {
  constructor() {
    this.transactions = [];
    this.customers = new Map();
    this.products = new Map();
    this.checkLater = [];

    // Initialize default products
    for (const [key, product] of Object.entries(DEFAULT_PRODUCTS)) {
      this.products.set(key, { ...product });
    }
  }

  /**
   * Add a transaction to the ledger
   * Returns: { success, transaction, warnings, flags }
   */
  addTransaction(parsedIntent) {
    const result = {
      success: false,
      transaction: null,
      warnings: [],
      flags: []
    };

    try {
      let transaction;

      switch (parsedIntent.type) {
        case 'sale':
          transaction = this.createSale(parsedIntent);
          break;
        case 'credit':
          transaction = this.createCredit(parsedIntent);
          break;
        case 'payment':
          transaction = this.createPayment(parsedIntent);
          break;
        case 'undo':
          transaction = this.createUndo();
          break;
        default:
          result.warnings.push(`Unknown transaction type: ${parsedIntent.type}`);
          return result;
      }

      // Validate transaction
      const validation = this.validateTransaction(transaction);
      if (!validation.valid) {
        result.warnings.push(...validation.errors);
        result.flags.push('check_later');

        // Still save but flag it
        this.checkLater.push({
          transaction,
          errors: validation.errors,
          timestamp: Date.now()
        });
      }

      // Apply transaction
      this.applyTransaction(transaction);

      result.success = true;
      result.transaction = transaction;
      result.flags = [...result.flags, ...(transaction.flags || [])];

      return result;

    } catch (error) {
      result.warnings.push(`Error processing transaction: ${error.message}`);
      return result;
    }
  }

  /**
   * Create sale transaction
   */
  createSale(intent) {
    const transaction = {
      id: this.generateId(),
      type: 'sale',
      timestamp: Date.now(),
      customer: intent.customer,
      items: intent.items,
      amount: intent.amount,
      flags: intent.flags || []
    };

    return transaction;
  }

  /**
   * Create credit transaction
   */
  createCredit(intent) {
    const transaction = {
      id: this.generateId(),
      type: 'credit',
      timestamp: Date.now(),
      customer: intent.customer,
      items: intent.items,
      amount: intent.amount,
      flags: [...(intent.flags || []), 'credit']
    };

    // Ensure customer exists
    if (intent.customer && !this.customers.has(intent.customer)) {
      this.customers.set(intent.customer, {
        name: intent.customer,
        balance: 0,
        createdAt: Date.now()
      });
    }

    return transaction;
  }

  /**
   * Create payment transaction
   */
  createPayment(intent) {
    const transaction = {
      id: this.generateId(),
      type: 'payment',
      timestamp: Date.now(),
      customer: intent.customer,
      amount: intent.amount,
      flags: intent.flags || []
    };

    return transaction;
  }

  /**
   * Create undo/reversal transaction
   */
  createUndo() {
    if (this.transactions.length === 0) {
      throw new Error('No transactions to undo');
    }

    const lastTransaction = this.transactions[this.transactions.length - 1];

    // Create reversal transaction
    const reversal = {
      id: this.generateId(),
      type: 'reversal',
      timestamp: Date.now(),
      originalTransactionId: lastTransaction.id,
      customer: lastTransaction.customer,
      items: lastTransaction.items?.map(item => ({
        ...item,
        qty: -item.qty // Negative quantity reverses the sale
      })) || [],
      amount: -(lastTransaction.amount || 0), // Negative amount
      flags: ['reversal', 'undo']
    };

    return reversal;
  }

  /**
   * Validate transaction before applying
   */
  validateTransaction(transaction) {
    const errors = [];

    // Check required fields
    if (!transaction.type) {
      errors.push('Missing transaction type');
    }

    if (!transaction.amount && transaction.type !== 'reversal') {
      errors.push('Missing amount');
    }

    // For sales/credits, check items
    if ((transaction.type === 'sale' || transaction.type === 'credit') && 
        (!transaction.items || transaction.items.length === 0)) {
      errors.push('No items in sale/credit');
    }

    // Check stock availability for sales
    if (transaction.type === 'sale' && transaction.items) {
      for (const item of transaction.items) {
        const product = this.products.get(item.product);
        if (product && product.stock < item.qty) {
          errors.push(`Insufficient stock for ${item.product}: have ${product.stock}, need ${item.qty}`);
        }
      }
    }

    // Check customer balance for payments
    if (transaction.type === 'payment' && transaction.customer) {
      const customer = this.customers.get(transaction.customer);
      if (customer && customer.balance < transaction.amount) {
        errors.push(`Payment exceeds balance: balance ${customer.balance}, payment ${transaction.amount}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Apply transaction to update state
   */
  applyTransaction(transaction) {
    // Add to transaction log
    this.transactions.push(transaction);

    switch (transaction.type) {
      case 'sale':
        this.applySale(transaction);
        break;
      case 'credit':
        this.applyCredit(transaction);
        break;
      case 'payment':
        this.applyPayment(transaction);
        break;
      case 'reversal':
        this.applyReversal(transaction);
        break;
    }
  }

  /**
   * Apply sale transaction
   */
  applySale(transaction) {
    // Update stock
    if (transaction.items) {
      for (const item of transaction.items) {
        const product = this.products.get(item.product);
        if (product) {
          product.stock -= item.qty;
        }
      }
    }
  }

  /**
   * Apply credit transaction
   */
  applyCredit(transaction) {
    // Update stock (same as sale)
    if (transaction.items) {
      for (const item of transaction.items) {
        const product = this.products.get(item.product);
        if (product) {
          product.stock -= item.qty;
        }
      }
    }

    // Update customer balance
    if (transaction.customer) {
      const customer = this.customers.get(transaction.customer);
      if (customer) {
        customer.balance += transaction.amount;
      }
    }
  }

  /**
   * Apply payment transaction
   */
  applyPayment(transaction) {
    if (transaction.customer) {
      const customer = this.customers.get(transaction.customer);
      if (customer) {
        customer.balance -= transaction.amount;
      }
    }
  }

  /**
   * Apply reversal transaction
   */
  applyReversal(transaction) {
    // Reverse stock changes
    if (transaction.items) {
      for (const item of transaction.items) {
        const product = this.products.get(item.product);
        if (product) {
          product.stock -= item.qty; // item.qty is negative, so this adds back
        }
      }
    }

    // Reverse customer balance if applicable
    if (transaction.customer && transaction.originalTransactionId) {
      const originalTx = this.transactions.find(t => t.id === transaction.originalTransactionId);
      if (originalTx && originalTx.type === 'credit') {
        const customer = this.customers.get(transaction.customer);
        if (customer) {
          customer.balance -= transaction.amount; // amount is negative, so this subtracts
        }
      }
    }
  }

  /**
   * Calculate profit for a date range
   */
  calculateProfit(startDate, endDate) {
    let revenue = 0;
    let costOfGoods = 0;
    let expenses = 0;

    for (const tx of this.transactions) {
      if (tx.timestamp >= startDate && tx.timestamp <= endDate) {
        if (tx.type === 'sale' || tx.type === 'credit') {
          revenue += tx.amount || 0;

          // Calculate cost of goods sold
          if (tx.items) {
            for (const item of tx.items) {
              const product = this.products.get(item.product);
              if (product) {
                costOfGoods += item.qty * product.costPrice;
              }
            }
          }
        } else if (tx.type === 'expense') {
          expenses += tx.amount || 0;
        }
      }
    }

    return {
      revenue,
      costOfGoods,
      expenses,
      profit: revenue - costOfGoods - expenses
    };
  }

  /**
   * Get today's profit
   */
  getTodayProfit() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return this.calculateProfit(today.getTime(), tomorrow.getTime());
  }

  /**
   * Find where money is being lost (lowest margin or slowest seller)
   */
  findMoneyLoss() {
    const productPerformance = new Map();

    // Calculate performance for each product
    for (const tx of this.transactions) {
      if ((tx.type === 'sale' || tx.type === 'credit') && tx.items) {
        for (const item of tx.items) {
          if (!productPerformance.has(item.product)) {
            productPerformance.set(item.product, {
              totalSold: 0,
              totalRevenue: 0,
              totalCost: 0,
              lastSale: 0
            });
          }

          const perf = productPerformance.get(item.product);
          const product = this.products.get(item.product);

          perf.totalSold += item.qty;
          perf.totalRevenue += item.qty * (product?.sellPrice || 0);
          perf.totalCost += item.qty * (product?.costPrice || 0);
          perf.lastSale = Math.max(perf.lastSale, tx.timestamp);
        }
      }
    }

    // Find lowest margin
    let lowestMargin = null;
    let lowestMarginProduct = null;

    for (const [product, perf] of productPerformance) {
      const margin = perf.totalRevenue > 0 ? 
        (perf.totalRevenue - perf.totalCost) / perf.totalRevenue : 0;

      if (lowestMargin === null || margin < lowestMargin) {
        lowestMargin = margin;
        lowestMarginProduct = product;
      }
    }

    // Find slowest seller (oldest last sale)
    let slowestSeller = null;
    let oldestLastSale = Infinity;

    for (const [product, perf] of productPerformance) {
      if (perf.lastSale < oldestLastSale) {
        oldestLastSale = perf.lastSale;
        slowestSeller = product;
      }
    }

    return {
      lowestMarginProduct,
      lowestMargin,
      slowestSeller,
      details: Array.from(productPerformance.entries()).map(([name, perf]) => ({
        name,
        ...perf,
        margin: perf.totalRevenue > 0 ? 
          ((perf.totalRevenue - perf.totalCost) / perf.totalRevenue * 100).toFixed(1) + '%' : '0%'
      }))
    };
  }

  /**
   * Get customer balance
   */
  getCustomerBalance(customerName) {
    const customer = this.customers.get(customerName);
    return customer ? customer.balance : 0;
  }

  /**
   * Get current stock for a product
   */
  getProductStock(productName) {
    const product = this.products.get(productName);
    return product ? product.stock : 0;
  }

  /**
   * Export ledger state for persistence
   */
  exportState() {
    return {
      transactions: this.transactions,
      customers: Array.from(this.customers.entries()),
      products: Array.from(this.products.entries()),
      checkLater: this.checkLater,
      exportedAt: Date.now()
    };
  }

  /**
   * Import ledger state from persistence
   */
  importState(state) {
    this.transactions = state.transactions || [];
    this.customers = new Map(state.customers || []);
    this.products = new Map(state.products || []);
    this.checkLater = state.checkLater || [];
  }

  /**
   * Generate unique ID
   */
  generateId() {
    return `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get all transactions
   */
  getTransactions() {
    return [...this.transactions];
  }

  /**
   * Get recent transactions (last N)
   */
  getRecentTransactions(count = 5) {
    return this.transactions.slice(-count).reverse();
  }
}
