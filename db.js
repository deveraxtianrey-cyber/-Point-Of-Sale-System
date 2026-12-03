// db.js — Client-side IndexedDB data layer replacing PHP + MySQL backend
(function (global) {
  'use strict';

  const DB_NAME = 'pos_db';
  const DB_VERSION = 2;
  let dbPromise = null;

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getLocalDateString(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function formatLocalTimestamp(date = new Date()) {
    return `${getLocalDateString(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
  }

  const DEFAULT_SEED_ITEMS = [
    { category: 'Beverages', name: 'Iced Coffee', price: 3.50, image_path: '' },
    { category: 'Beverages', name: 'Green Tea', price: 2.75, image_path: '' },
    { category: 'Beverages', name: 'Lemonade', price: 2.50, image_path: '' },
    { category: 'Snacks', name: 'Croissant', price: 3.00, image_path: '' },
    { category: 'Snacks', name: 'Chocolate Muffin', price: 2.80, image_path: '' },
    { category: 'Snacks', name: 'French Fries', price: 3.25, image_path: '' },
    { category: 'Meals', name: 'Club Sandwich', price: 6.50, image_path: '' },
    { category: 'Meals', name: 'Chicken Pasta', price: 8.90, image_path: '' }
  ];

  function openDB() {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in global)) {
        reject(new Error('IndexedDB is not supported in this browser.'));
        return;
      }

      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = function (event) {
        const db = event.target.result;
        const tx = event.target.transaction;

        let stockStore;
        if (!db.objectStoreNames.contains('stock')) {
          stockStore = db.createObjectStore('stock', { keyPath: 'id', autoIncrement: true });
          stockStore.createIndex('category', 'category', { unique: false });
          stockStore.createIndex('name', 'name', { unique: false });
        } else {
          stockStore = tx.objectStore('stock');
        }

        if (!db.objectStoreNames.contains('sales')) {
          const salesStore = db.createObjectStore('sales', { keyPath: 'id', autoIncrement: true });
          salesStore.createIndex('created_at', 'created_at', { unique: false });
        }

        if (!db.objectStoreNames.contains('sales_items')) {
          const itemsStore = db.createObjectStore('sales_items', { keyPath: 'id', autoIncrement: true });
          itemsStore.createIndex('sale_id', 'sale_id', { unique: false });
        }

        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };

      req.onsuccess = function (event) {
        const db = event.target.result;
        db.onversionchange = function () {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = function (event) {
        dbPromise = null;
        reject(event.target.error || new Error('Failed to open IndexedDB'));
      };
    });

    return dbPromise;
  }

  function reqToPromise(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Transaction failed'));
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  }

  async function getCategories() {
    const db = await openDB();
    const tx = db.transaction('stock', 'readonly');
    const items = await reqToPromise(tx.objectStore('stock').getAll());
    const set = new Set();
    items.forEach(it => {
      const cat = (it.category || '').trim();
      if (cat !== '') set.add(cat);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }

  async function getItems({ category = '', search = '', all = false } = {}) {
    const db = await openDB();
    const tx = db.transaction('stock', 'readonly');
    const store = tx.objectStore('stock');
    const q = (search || '').trim().toLowerCase();
    const cat = (category || '').trim();

    let items;
    if (q !== '') {
      const allItems = await reqToPromise(store.getAll());
      items = allItems.filter(it =>
        (it.name || '').toLowerCase().includes(q) ||
        (it.category || '').toLowerCase().includes(q)
      );
    } else if (all || cat === '__ALL__') {
      items = await reqToPromise(store.getAll());
    } else if (cat !== '') {
      const idx = store.index('category');
      items = await reqToPromise(idx.getAll(cat));
    } else {
      throw new Error('Category required');
    }

    return items
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
      .map(it => ({
        id: it.id,
        category: it.category,
        name: it.name,
        price: Number(it.price),
        image_path: it.image_path || ''
      }));
  }

  async function getSetting(key) {
    const db = await openDB();
    const tx = db.transaction('settings', 'readonly');
    const row = await reqToPromise(tx.objectStore('settings').get(key));
    return row ? row.value : null;
  }

  async function setSetting(key, value) {
    const db = await openDB();
    const tx = db.transaction('settings', 'readwrite');
    await reqToPromise(tx.objectStore('settings').put({ key, value }));
    await txDone(tx);
  }

  async function addStockItem({ category, name, price, imageFile }) {
    const cleanCat = (category || '').trim();
    const cleanName = (name || '').trim();
    const numPrice = parseFloat(price);

    if (!cleanCat || !cleanName || Number.isNaN(numPrice)) {
      throw new Error('Please provide category, name and price');
    }
    if (numPrice <= 0) {
      throw new Error('Invalid price');
    }

    let imageDataUrl = '';
    if (imageFile && imageFile.size > 0) {
      const maxSize = 5 * 1024 * 1024;
      if (imageFile.size > maxSize) {
        throw new Error('Image too large (max 5 MB)');
      }
      if (!imageFile.type || !imageFile.type.startsWith('image/')) {
        throw new Error('Uploaded file is not an image');
      }
      imageDataUrl = await readFileAsDataUrl(imageFile);
    } else {
      throw new Error('Please select an image');
    }

    const db = await openDB();
    const tx = db.transaction('stock', 'readwrite');
    const store = tx.objectStore('stock');
    const id = await reqToPromise(store.add({
      category: cleanCat,
      name: cleanName,
      price: Math.round(numPrice * 100) / 100,
      image_path: imageDataUrl,
      created_at: formatLocalTimestamp()
    }));
    await txDone(tx);
    return { status: 'success', id };
  }

  async function createSale(payload) {
    const items = Array.isArray(payload && payload.items) ? payload.items : [];
    if (items.length === 0) {
      throw new Error('No items provided');
    }

    const subtotal = Number(payload.subtotal) || 0;
    const discount = Number(payload.discount) || 0;
    const total = Number(payload.total) || 0;
    const paid = Number(payload.paid) || 0;
    const balance = Number(payload.balance) || 0;
    const orderType = payload.order_type || 'dine-in';
    const orderNumber = parseInt(payload.order_number, 10) || 0;
    const createdAt = formatLocalTimestamp();

    const db = await openDB();
    const tx = db.transaction(['sales', 'sales_items'], 'readwrite');
    const salesStore = tx.objectStore('sales');
    const itemsStore = tx.objectStore('sales_items');

    const saleId = await reqToPromise(salesStore.add({
      subtotal,
      discount,
      total,
      order_type: orderType,
      order_number: orderNumber,
      paid,
      balance,
      created_at: createdAt
    }));

    items.forEach(it => {
      const stockId = it.id !== null && it.id !== undefined ? parseInt(it.id, 10) : null;
      const qty = parseInt(it.qty, 10) || 1;
      const unitPrice = Number(it.price) || 0;
      const totalPrice = it.total !== undefined ? Number(it.total) : unitPrice * qty;

      itemsStore.add({
        sale_id: saleId,
        stock_id: stockId && stockId > 0 ? stockId : null,
        name: it.name || '',
        qty,
        unit_price: unitPrice,
        total_price: totalPrice
      });
    });

    await txDone(tx);
    return { status: 'success', sale_id: saleId, created_at: createdAt };
  }

  async function getSaleWithItems(saleId) {
    const id = parseInt(saleId, 10);
    if (!id || id <= 0) return null;

    const db = await openDB();
    const tx = db.transaction(['sales', 'sales_items'], 'readonly');
    const sale = await reqToPromise(tx.objectStore('sales').get(id));
    if (!sale) return null;

    const itemsIdx = tx.objectStore('sales_items').index('sale_id');
    const items = await reqToPromise(itemsIdx.getAll(id));
    items.sort((a, b) => a.id - b.id);
    return { sale, items };
  }

  async function getSalesReport(startDate = '', endDate = '', { asc = false } = {}) {
    const startDt = startDate ? `${startDate} 00:00:00` : '1970-01-01 00:00:00';
    const endDt = endDate ? `${endDate} 23:59:59` : `${getLocalDateString()} 23:59:59`;

    const db = await openDB();
    const tx = db.transaction(['sales', 'sales_items'], 'readonly');
    const allSales = await reqToPromise(tx.objectStore('sales').getAll());
    const allSaleItems = await reqToPromise(tx.objectStore('sales_items').getAll());

    const matchingSales = allSales
      .filter(s => s.created_at >= startDt && s.created_at <= endDt)
      .sort((a, b) => asc
        ? a.created_at.localeCompare(b.created_at) || (a.id - b.id)
        : b.created_at.localeCompare(a.created_at) || (b.id - a.id)
      );

    const matchingIds = new Set(matchingSales.map(s => s.id));
    let totalItems = 0;
    allSaleItems.forEach(si => {
      if (matchingIds.has(si.sale_id)) {
        totalItems += Number(si.qty) || 0;
      }
    });

    return { sales: matchingSales, total_items: totalItems };
  }

  function escapeCsvCell(val) {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  async function exportSalesCsv(startDate = '', endDate = '') {
    const { sales } = await getSalesReport(startDate, endDate, { asc: true });
    const rows = [
      ['sale_id', 'date', 'subtotal', 'discount', 'total', 'paid', 'balance']
    ];
    sales.forEach(s => {
      rows.push([
        s.id,
        s.created_at,
        Number(s.subtotal || 0).toFixed(2),
        Number(s.discount || 0).toFixed(2),
        Number(s.total || 0).toFixed(2),
        Number(s.paid || 0).toFixed(2),
        Number(s.balance || 0).toFixed(2)
      ]);
    });

    const csvContent = rows.map(r => r.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}_${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales_report_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function resetDatabase() {
    if (dbPromise) {
      try {
        const db = await dbPromise;
        db.close();
      } catch (e) {}
      dbPromise = null;
    }

    await new Promise((resolve, reject) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Failed to delete database'));
      req.onblocked = () => {
        // Proceed after closing our own connection; other tabs may hold a lock
        reject(new Error('Database reset blocked by another open tab. Close other POS tabs and try again.'));
      };
    });

    try {
      localStorage.removeItem('store_info');
      sessionStorage.removeItem('pos_admin_unlocked');
    } catch (e) {}
  }

  global.PosDB = {
    openDB,
    getLocalDateString,
    formatLocalTimestamp,
    getCategories,
    getItems,
    getSetting,
    setSetting,
    addStockItem,
    createSale,
    getSaleWithItems,
    getSalesReport,
    exportSalesCsv,
    resetDatabase
  };
})(window);
