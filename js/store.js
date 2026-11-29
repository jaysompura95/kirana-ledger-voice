// LocalStorage-backed Kirana Ledger Store

const STORAGE_KEY = 'kirana_ledger_voice_v1';

const DEFAULT_STATE = {
  language: 'hinglish', // 'hindi' | 'hinglish' | 'regional'
  customers: [
    { name: 'Ramesh Sharma', balance: 900, updatedAt: 'Today, 10:15 AM' },
    { name: 'Ramesh Yadav', balance: 450, updatedAt: 'Yesterday' },
    { name: 'Sunita Devi', balance: 220, updatedAt: 'Yesterday' }
  ],
  stock: [
    { name: 'Tata Salt', qty: 4, unit: 'packet', threshold: 6 },
    { name: 'Amul Milk', qty: 6, unit: 'packet', threshold: 8 },
    { name: 'Sugar (Chini)', qty: 12, unit: 'kg', threshold: 8 },
    { name: 'Maggi', qty: 14, unit: 'packet', threshold: 10 },
    { name: 'Parle-G', qty: 18, unit: 'packet', threshold: 10 }
  ],
  entries: [
    {
      id: 'e1',
      entry_type: 'credit',
      customer_name: 'Ramesh Sharma',
      amount: 250,
      item_name: 'Sugar (Chini)',
      quantity_or_stock_left: null,
      timestamp: 'Today, 10:15 AM'
    },
    {
      id: 'e2',
      entry_type: 'payment',
      customer_name: 'Sunita Devi',
      amount: 300,
      item_name: null,
      quantity_or_stock_left: null,
      timestamp: 'Yesterday, 6:40 PM'
    },
    {
      id: 'e3',
      entry_type: 'stock',
      customer_name: null,
      amount: null,
      item_name: 'Tata Salt',
      quantity_or_stock_left: 4,
      unit: 'packet',
      timestamp: 'Yesterday, 4:10 PM'
    }
  ]
};

function cloneDefault() {
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

export function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefault();
    const parsed = JSON.parse(raw);
    return { ...cloneDefault(), ...parsed };
  } catch {
    return cloneDefault();
  }
}

export function saveStore(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

export function resetStore() {
  const fresh = cloneDefault();
  saveStore(fresh);
  return fresh;
}

export function getCustomerBalance(state, customerName) {
  if (!customerName) return 0;
  const found = state.customers.find(
    (c) => c.name.toLowerCase() === customerName.toLowerCase()
  );
  return found ? found.balance : 0;
}

export function getTotalUdhar(state) {
  return state.customers.reduce((sum, c) => sum + Math.max(0, c.balance), 0);
}

export function formatINR(num) {
  if (num === null || num === undefined || Number.isNaN(num)) return '0';
  return Number(num).toLocaleString('en-IN');
}

export function commitLedgerEntry(state, draft) {
  const nowLabel = new Date().toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit'
  });

  if (draft.customer_name && (draft.entry_type === 'credit' || draft.entry_type === 'payment')) {
    let customer = state.customers.find(
      (c) => c.name.toLowerCase() === draft.customer_name.toLowerCase()
    );
    if (!customer) {
      customer = { name: draft.customer_name, balance: 0, updatedAt: `Today, ${nowLabel}` };
      state.customers.unshift(customer);
    }
    const amt = Number(draft.amount || 0);
    if (draft.entry_type === 'credit') {
      customer.balance += amt;
    } else if (draft.entry_type === 'payment') {
      customer.balance = Math.max(0, customer.balance - amt);
    }
    customer.updatedAt = `Today, ${nowLabel}`;
  }

  if (draft.item_name && draft.quantity_or_stock_left !== null && draft.quantity_or_stock_left !== undefined) {
    let stockItem = state.stock.find(
      (s) => s.name.toLowerCase() === draft.item_name.toLowerCase()
    );
    if (!stockItem) {
      stockItem = {
        name: draft.item_name,
        qty: Number(draft.quantity_or_stock_left),
        unit: draft.unit || 'packet',
        threshold: 10
      };
      state.stock.unshift(stockItem);
    } else {
      stockItem.qty = Number(draft.quantity_or_stock_left);
    }
  }

  state.entries.unshift({
    id: 'e_' + Date.now(),
    entry_type: draft.entry_type,
    customer_name: draft.customer_name || null,
    amount: draft.amount ?? null,
    item_name: draft.item_name || null,
    quantity_or_stock_left: draft.quantity_or_stock_left ?? null,
    unit: draft.unit || 'packet',
    timestamp: `Today, ${nowLabel}`
  });

  saveStore(state);
  return state;
}
