// store.js - Hand-written Promise wrapper for IndexedDB (No raw callbacks)

const DB_NAME = 'bolsetu_db';
const DB_VERSION = 1;
const TX_STORE = 'transactions';

class Store {
  constructor() {
    this.db = null;
    this._initPromise = null;
  }

  /**
   * Initializes IndexedDB database
   * @returns {Promise<IDBDatabase>}
   */
  init() {
    if (this.db) {
      return Promise.resolve(this.db);
    }
    if (this._initPromise) {
      return this._initPromise;
    }

    this._initPromise = new Promise((resolve, reject) => {
      // Check if IndexedDB is available (browser environment)
      if (typeof indexedDB === 'undefined') {
        // Fallback for non-browser/test environments
        return resolve(null);
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(TX_STORE)) {
          const store = db.createObjectStore(TX_STORE, { keyPath: 'id' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('type', 'type', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onerror = (event) => {
        reject(new Error('IndexedDB open error: ' + event.target.error));
      };
    });

    return this._initPromise;
  }

  /**
   * Appends a transaction to IndexedDB
   * @param {Object} transaction
   * @returns {Promise<string>}
   */
  async saveTransaction(transaction) {
    const db = await this.init();
    if (!db) {
      // Memory / LocalStorage fallback
      this._saveFallback(transaction);
      return transaction.id;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction([TX_STORE], 'readwrite');
      const store = tx.objectStore(TX_STORE);
      const req = store.put(transaction);

      req.onsuccess = () => resolve(transaction.id);
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Loads all transactions ordered by timestamp
   * @returns {Promise<Array<Object>>}
   */
  async loadTransactions() {
    const db = await this.init();
    if (!db) {
      return this._loadFallback();
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction([TX_STORE], 'readonly');
      const store = tx.objectStore(TX_STORE);
      const req = store.getAll();

      req.onsuccess = () => {
        const list = req.result || [];
        list.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Clears database
   * @returns {Promise<void>}
   */
  async clearAll() {
    const db = await this.init();
    if (!db) {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('bolsetu_fallback_txs');
      }
      return;
    }

    return new Promise((resolve, reject) => {
      const tx = db.transaction([TX_STORE], 'readwrite');
      const store = tx.objectStore(TX_STORE);
      const req = store.clear();

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  _saveFallback(tx) {
    if (typeof localStorage === 'undefined') return;
    try {
      const existing = JSON.parse(localStorage.getItem('bolsetu_fallback_txs') || '[]');
      existing.push(tx);
      localStorage.setItem('bolsetu_fallback_txs', JSON.stringify(existing));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }

  _loadFallback() {
    if (typeof localStorage === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem('bolsetu_fallback_txs') || '[]');
    } catch (e) {
      return [];
    }
  }
}

export const store = new Store();
