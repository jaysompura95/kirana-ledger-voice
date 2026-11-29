import {
  loadStore,
  saveStore,
  resetStore,
  getCustomerBalance,
  getTotalUdhar,
  formatINR,
  commitLedgerEntry
} from './store.js';
import {
  parseVoiceUtterance,
  isConfirmationIntent,
  isRejectionIntent,
  normalizeSpokenNumbers
} from './parser.js';
import {
  isSpeechRecognitionSupported,
  startListening,
  speakText,
  stopSpeaking
} from './speech.js';

let state = loadStore();
let activeTab = 'recent';
let searchQuery = '';
let currentMode = 'IDLE'; // 'IDLE' | 'LISTENING' | 'CLARIFY' | 'CONFIRM' | 'LOOKUP'
let pendingDraft = null;
let pendingUncertainField = null;
let activeRecognition = null;
let holdTimer = null;
let isHoldGesture = false;

// DOM Elements
const el = {
  todaySummary: document.getElementById('today-summary'),
  btnAbout: document.getElementById('btn-about'),
  aboutModal: document.getElementById('about-modal'),
  btnCloseAbout: document.getElementById('btn-close-about'),
  btnResetDemo: document.getElementById('btn-reset-demo'),
  langPills: document.querySelectorAll('.lang-pill'),
  voiceStatusCard: document.getElementById('voice-status-card'),
  statusBadge: document.getElementById('status-badge'),
  waveform: document.getElementById('waveform'),
  btnCancelVoice: document.getElementById('btn-cancel-voice'),
  liveTranscript: document.getElementById('live-transcript'),
  systemPromptText: document.getElementById('system-prompt-text'),

  clarifyCard: document.getElementById('clarify-card'),
  clarifyQuestion: document.getElementById('clarify-question'),
  clarifyOptions: document.getElementById('clarify-options'),

  confirmCard: document.getElementById('confirm-card'),
  confirmTypeBadge: document.getElementById('confirm-type-badge'),
  confirmFields: document.getElementById('confirm-fields'),
  confirmBalancePreview: document.getElementById('confirm-balance-preview'),
  confirmReadbackText: document.getElementById('confirm-readback-text'),
  btnManualEdit: document.getElementById('btn-manual-edit'),
  btnRejectEntry: document.getElementById('btn-reject-entry'),
  btnConfirmEntry: document.getElementById('btn-confirm-entry'),

  lookupCard: document.getElementById('lookup-card'),
  lookupBody: document.getElementById('lookup-body'),
  btnCloseLookup: document.getElementById('btn-close-lookup'),

  tabBtns: document.querySelectorAll('.tab-btn'),
  ledgerSearch: document.getElementById('ledger-search'),
  ledgerList: document.getElementById('ledger-list'),

  micWrapper: document.getElementById('mic-pulse-ring').parentElement,
  btnMic: document.getElementById('btn-mic'),
  micHint: document.getElementById('mic-hint'),

  simChips: document.querySelectorAll('.sim-chip'),
  manualVoiceForm: document.getElementById('manual-voice-form'),
  manualVoiceInput: document.getElementById('manual-voice-input'),

  editModal: document.getElementById('edit-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnCancelEdit: document.getElementById('btn-cancel-edit'),
  editForm: document.getElementById('edit-entry-form'),
  editType: document.getElementById('edit-type'),
  editCustomer: document.getElementById('edit-customer'),
  editAmount: document.getElementById('edit-amount'),
  editItem: document.getElementById('edit-item'),
  editQty: document.getElementById('edit-qty'),

  toast: document.getElementById('toast')
};

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  setTimeout(() => el.toast.classList.add('hidden'), 2400);
}

function hideAllCards() {
  el.voiceStatusCard.classList.add('hidden');
  el.voiceStatusCard.classList.remove('noise-alert');
  el.clarifyCard.classList.add('hidden');
  el.confirmCard.classList.add('hidden');
  el.lookupCard.classList.add('hidden');
}

function setMicState(status) {
  el.micWrapper.classList.remove('listening', 'noise-highlight');
  el.waveform.classList.add('hidden');
  if (status === 'listening') {
    el.micWrapper.classList.add('listening');
    el.waveform.classList.remove('hidden');
    el.micHint.textContent = 'Sun raha hoon... Bolein';
  } else if (status === 'noise') {
    el.micWrapper.classList.add('noise-highlight');
    el.micHint.textContent = 'Mic ke paas saaf bolein (Tap to retry)';
  } else if (currentMode === 'CONFIRM') {
    el.micHint.textContent = 'Bolein “Haan” ya “Nahi / Badlo”';
  } else if (currentMode === 'CLARIFY') {
    el.micHint.textContent = 'Jawab bolein ya upar tap karein';
  } else {
    el.micHint.textContent = 'Tap ya Hold karke bolein • e.g. “Ramesh ke 200 udhar”';
  }
}

function renderHeaderAndLang() {
  el.todaySummary.textContent = `₹${formatINR(getTotalUdhar(state))} Total Udhar`;
  el.langPills.forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.lang === state.language);
  });
}

function renderLedgerList() {
  el.tabBtns.forEach((btn) => {
    const isActive = btn.dataset.tab === activeTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', String(isActive));
  });

  el.ledgerList.innerHTML = '';

  const q = searchQuery.trim().toLowerCase();

  if (activeTab === 'recent') {
    const filtered = state.entries.filter((entry) => {
      if (!q) return true;
      return (
        (entry.customer_name || '').toLowerCase().includes(q) ||
        (entry.item_name || '').toLowerCase().includes(q)
      );
    });
    if (filtered.length === 0) {
      el.ledgerList.innerHTML = '<li class="ledger-item"><span class="item-meta">Koi entry nahi mili.</span></li>';
      return;
    }
    filtered.slice(0, 12).forEach((entry) => {
      const li = document.createElement('li');
      li.className = 'ledger-item';

      const title =
        entry.entry_type === 'stock'
          ? `📦 ${entry.item_name || 'Stock Update'}`
          : entry.customer_name || 'Customer';

      const metaParts = [entry.timestamp];
      if (entry.entry_type === 'credit') metaParts.unshift('Udhar');
      if (entry.entry_type === 'payment') metaParts.unshift('Jama / Payment');
      if (entry.item_name && entry.entry_type !== 'stock') {
        metaParts.push(`${entry.item_name} (${entry.quantity_or_stock_left ?? ''} bacha)`);
      }

      let rightHtml = '';
      if (entry.amount !== null && entry.amount !== undefined) {
        const sign = entry.entry_type === 'payment' ? '-' : '+';
        rightHtml = `<span class="item-amount ${entry.entry_type}">${sign}₹${formatINR(entry.amount)}</span>`;
      } else if (entry.quantity_or_stock_left !== null && entry.quantity_or_stock_left !== undefined) {
        rightHtml = `<span class="item-amount stock">${entry.quantity_or_stock_left} ${entry.unit || 'pkt'}</span>`;
      }

      li.innerHTML = `
        <div class="item-left">
          <span class="item-title">${title}</span>
          <span class="item-meta">${metaParts.join(' • ')}</span>
        </div>
        <div class="item-right">${rightHtml}</div>
      `;
      el.ledgerList.appendChild(li);
    });
  } else if (activeTab === 'customers') {
    state.customers
      .filter((cust) => !q || cust.name.toLowerCase().includes(q))
      .forEach((cust) => {
        const li = document.createElement('li');
        li.className = 'ledger-item';
        const waText = encodeURIComponent(
          `Namaste ${cust.name} ji, Sharma General Store par aapka ₹${formatINR(cust.balance)} udhar baaki hai. Kripya suvidha anusar jama karein.`
        );
        const remindLink =
          cust.balance > 0
            ? `<a class="wa-remind-btn" href="https://wa.me/?text=${waText}" target="_blank" rel="noopener">📲 Remind</a>`
            : '';
        li.innerHTML = `
          <div class="item-left">
            <span class="item-title">${cust.name}</span>
            <span class="item-meta">Updated: ${cust.updatedAt}</span>
          </div>
          <div class="item-right">
            <div class="item-amount ${cust.balance > 0 ? 'credit' : 'payment'}">₹${formatINR(cust.balance)}</div>
            ${remindLink}
          </div>
        `;
        el.ledgerList.appendChild(li);
      });
  } else if (activeTab === 'stock') {
    const sorted = [...state.stock]
      .filter((item) => !q || item.name.toLowerCase().includes(q))
      .sort((a, b) => a.qty - b.qty);
    sorted.forEach((item) => {
      const isLow = item.qty <= item.threshold;
      const li = document.createElement('li');
      li.className = 'ledger-item';
      li.innerHTML = `
        <div class="item-left">
          <span class="item-title">${item.name}</span>
          <span class="item-meta">${isLow ? '<span class="low-stock-pill">Low Stock</span>' : 'In Stock'}</span>
        </div>
        <div class="item-right">
          <span class="item-amount stock">${item.qty} ${item.unit}</span>
        </div>
      `;
      el.ledgerList.appendChild(li);
    });
  }
}

function buildReadbackText(draft) {
  const lang = state.language;
  const oldBal = getCustomerBalance(state, draft.customer_name);
  const amt = Number(draft.amount || 0);
  const newBal =
    draft.entry_type === 'credit'
      ? oldBal + amt
      : draft.entry_type === 'payment'
        ? Math.max(0, oldBal - amt)
        : oldBal;

  const parts = [];
  if (draft.entry_type === 'credit' && draft.customer_name) {
    if (lang === 'regional') {
      parts.push(`${draft.customer_name} ke udhaar ab ${formatINR(newBal)} rupaiya ho gail`);
    } else if (lang === 'hindi') {
      parts.push(`${draft.customer_name} का उधार अब ${formatINR(newBal)} रुपये`);
    } else {
      parts.push(`${draft.customer_name} ka udhar ab ${formatINR(newBal)} rupaye`);
    }
  } else if (draft.entry_type === 'payment' && draft.customer_name) {
    parts.push(`${draft.customer_name} ne ${formatINR(amt)} rupaye diye, ab ${formatINR(newBal)} rupaye baaki hai`);
  }

  if (draft.item_name && draft.quantity_or_stock_left !== null && draft.quantity_or_stock_left !== undefined) {
    parts.push(`${draft.item_name} ${draft.quantity_or_stock_left} bachi hai`);
  }

  const question = lang === 'regional' ? 'Save kar di?' : lang === 'hindi' ? 'सेव करूँ?' : 'Save karoon?';
  return `${parts.join(', ')}. ${question}`;
}

function showConfirmCard(draft) {
  currentMode = 'CONFIRM';
  pendingDraft = draft;
  hideAllCards();
  el.confirmCard.classList.remove('hidden');

  el.confirmTypeBadge.className = `type-badge ${draft.entry_type}`;
  el.confirmTypeBadge.textContent =
    draft.entry_type === 'credit'
      ? 'UDHAR (CREDIT)'
      : draft.entry_type === 'payment'
        ? 'JAMA (PAYMENT)'
        : 'STOCK UPDATE';

  const rows = [];
  if (draft.customer_name) {
    rows.push(`
      <div class="field-row">
        <span class="field-label">Customer</span>
        <span class="field-value">${draft.customer_name}</span>
      </div>
    `);
  }
  if (draft.amount !== null && draft.amount !== undefined && draft.entry_type !== 'stock') {
    const cls = draft.entry_type === 'payment' ? 'payment-amount' : 'big-amount';
    rows.push(`
      <div class="field-row">
        <span class="field-label">${draft.entry_type === 'payment' ? 'Jama Amount' : 'Udhar Amount'}</span>
        <span class="field-value ${cls}">₹${formatINR(draft.amount)}</span>
      </div>
    `);
  }
  if (draft.item_name) {
    rows.push(`
      <div class="field-row">
        <span class="field-label">Item Stock</span>
        <span class="field-value">${draft.item_name} — ${draft.quantity_or_stock_left ?? '?'} ${draft.unit || 'pkt'}</span>
      </div>
    `);
  }
  el.confirmFields.innerHTML = rows.join('');

  if (draft.customer_name && (draft.entry_type === 'credit' || draft.entry_type === 'payment')) {
    const oldBal = getCustomerBalance(state, draft.customer_name);
    const amt = Number(draft.amount || 0);
    const newBal = draft.entry_type === 'credit' ? oldBal + amt : Math.max(0, oldBal - amt);
    el.confirmBalancePreview.classList.remove('hidden');
    el.confirmBalancePreview.innerHTML = `
      <span>Pichhla Baaki: ₹${formatINR(oldBal)}</span>
      <span>Naya Baaki: ₹${formatINR(newBal)}</span>
    `;
  } else {
    el.confirmBalancePreview.classList.add('hidden');
  }

  const readback = buildReadbackText(draft);
  el.confirmReadbackText.textContent = readback;
  setMicState('idle');
  speakText(readback, state.language);
}

function showClarifyCard(draft) {
  currentMode = 'CLARIFY';
  pendingDraft = draft;
  hideAllCards();
  el.clarifyCard.classList.remove('hidden');
  el.clarifyOptions.innerHTML = '';

  if (draft.uncertainFields.includes('customer_ambiguous') && draft.ambiguousCustomers?.length) {
    pendingUncertainField = 'customer_ambiguous';
    const firstWord = draft.ambiguousCustomers[0].split(' ')[0];
    const lastNames = draft.ambiguousCustomers.map((n) => n.split(' ').slice(1).join(' ') || n);
    const question = `Kaunsa ${firstWord}—${lastNames.join(' ya ')}?`;
    el.clarifyQuestion.textContent = question;

    draft.ambiguousCustomers.forEach((fullName) => {
      const btn = document.createElement('button');
      btn.className = 'clarify-chip';
      btn.textContent = fullName;
      btn.addEventListener('click', () => {
        pendingDraft.customer_name = fullName;
        pendingDraft.ambiguousCustomers = null;
        pendingDraft.uncertainFields = pendingDraft.uncertainFields.filter(
          (f) => f !== 'customer_ambiguous'
        );
        proceedAfterClarification();
      });
      el.clarifyOptions.appendChild(btn);
    });

    speakText(question, state.language);
  } else if (draft.uncertainFields.includes('amount_missing')) {
    pendingUncertainField = 'amount_missing';
    const question = `${draft.customer_name || 'Customer'} ke kitne rupaye likhne hain?`;
    el.clarifyQuestion.textContent = question;

    [50, 100, 200, 500].forEach((preset) => {
      const btn = document.createElement('button');
      btn.className = 'clarify-chip';
      btn.textContent = `₹${preset}`;
      btn.addEventListener('click', () => {
        pendingDraft.amount = preset;
        pendingDraft.uncertainFields = pendingDraft.uncertainFields.filter(
          (f) => f !== 'amount_missing'
        );
        proceedAfterClarification();
      });
      el.clarifyOptions.appendChild(btn);
    });
    speakText(question, state.language);
  } else if (draft.uncertainFields.includes('customer_missing')) {
    pendingUncertainField = 'customer_missing';
    const question = 'Kis grahak ke naam likhna hai?';
    el.clarifyQuestion.textContent = question;
    state.customers.slice(0, 3).forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'clarify-chip';
      btn.textContent = c.name;
      btn.addEventListener('click', () => {
        pendingDraft.customer_name = c.name;
        pendingDraft.uncertainFields = pendingDraft.uncertainFields.filter(
          (f) => f !== 'customer_missing'
        );
        proceedAfterClarification();
      });
      el.clarifyOptions.appendChild(btn);
    });
    speakText(question, state.language);
  } else {
    openEditModal(draft);
  }
  setMicState('idle');
}

function proceedAfterClarification() {
  if (!pendingDraft) return;
  if (pendingDraft.uncertainFields.length > 0) {
    showClarifyCard(pendingDraft);
  } else if (pendingDraft.entry_type === 'lookup') {
    showLookupResult(pendingDraft.customer_name);
  } else {
    showConfirmCard(pendingDraft);
  }
}

function showLookupResult(customerName) {
  currentMode = 'LOOKUP';
  hideAllCards();
  el.lookupCard.classList.remove('hidden');

  const bal = getCustomerBalance(state, customerName);
  el.lookupBody.innerHTML = `
    <h3>${customerName}</h3>
    <div class="lookup-due">₹${formatINR(bal)}</div>
    <p class="lookup-sub">${bal > 0 ? 'Kul baaki udhar' : 'Koi udhar baaki nahi hai'}</p>
  `;
  const msg =
    bal > 0
      ? `${customerName} ka ${formatINR(bal)} rupaye baaki hai.`
      : `${customerName} ka koi udhar baaki nahi hai.`;
  speakText(msg, state.language);
  setMicState('idle');
}

function handleNoiseDetected(transcript = '') {
  currentMode = 'IDLE';
  hideAllCards();
  el.voiceStatusCard.classList.remove('hidden');
  el.voiceStatusCard.classList.add('noise-alert');
  el.statusBadge.textContent = 'Shor / Low Clarity';
  el.liveTranscript.textContent = transcript ? `“${transcript}”` : 'Aawaz saaf nahi aayi';
  const prompt = 'Dukaan mein shor hai, kripya thoda saaf ya mic ke paas bolen';
  el.systemPromptText.textContent = prompt;
  setMicState('noise');
  speakText(prompt, state.language);
}

function handleFinalTranscript(text) {
  if (!text) return;

  // Handle voice confirmation/rejection while on CONFIRM card
  if (currentMode === 'CONFIRM' && pendingDraft) {
    if (isConfirmationIntent(text)) {
      confirmAndSavePending();
      return;
    }
    if (isRejectionIntent(text)) {
      const msg = 'Theek hai, kaunsi cheez badalni hai—naam, rupaye ya item?';
      speakText(msg, state.language);
      openEditModal(pendingDraft);
      return;
    }
  }

  // Handle voice answer during CLARIFY mode (keep existing fields intact!)
  if (currentMode === 'CLARIFY' && pendingDraft) {
    if (pendingUncertainField === 'customer_ambiguous' && pendingDraft.ambiguousCustomers) {
      const lower = text.toLowerCase();
      const matched = pendingDraft.ambiguousCustomers.find((fullName) =>
        fullName
          .toLowerCase()
          .split(/\s+/)
          .some((part) => part.length >= 3 && lower.includes(part))
      );
      if (matched) {
        pendingDraft.customer_name = matched;
        pendingDraft.ambiguousCustomers = null;
        pendingDraft.uncertainFields = pendingDraft.uncertainFields.filter(
          (f) => f !== 'customer_ambiguous'
        );
        proceedAfterClarification();
        return;
      }
    } else if (pendingUncertainField === 'amount_missing') {
      const norm = normalizeSpokenNumbers(text);
      const m = norm.match(/\b(\d+)\b/);
      if (m) {
        pendingDraft.amount = Number(m[1]);
        pendingDraft.uncertainFields = pendingDraft.uncertainFields.filter(
          (f) => f !== 'amount_missing'
        );
        proceedAfterClarification();
        return;
      }
    }
  }

  // Normal full parse
  const parsed = parseVoiceUtterance(text, state.customers);
  if (parsed.uncertainFields.length > 0) {
    showClarifyCard(parsed);
  } else if (parsed.entry_type === 'lookup') {
    showLookupResult(parsed.customer_name);
  } else {
    showConfirmCard(parsed);
  }
}

function confirmAndSavePending() {
  if (!pendingDraft) return;
  state = commitLedgerEntry(state, pendingDraft);
  pendingDraft = null;
  currentMode = 'IDLE';
  hideAllCards();
  renderHeaderAndLang();
  renderLedgerList();
  setMicState('idle');
  showToast('✓ Save ho gaya');
  speakText('Save ho gaya.', state.language);
}

function openEditModal(draft) {
  el.editType.value = draft.entry_type === 'lookup' ? 'credit' : draft.entry_type;
  el.editCustomer.value = draft.customer_name || '';
  el.editAmount.value = draft.amount ?? '';
  el.editItem.value = draft.item_name || '';
  el.editQty.value = draft.quantity_or_stock_left ?? '';
  el.editModal.classList.remove('hidden');
}

function closeEditModal() {
  el.editModal.classList.add('hidden');
}

function beginVoiceCapture() {
  stopSpeaking();
  if (!isSpeechRecognitionSupported()) {
    showToast('Browser mic unavailable — use Demo Scenarios below');
    return;
  }
  if (activeRecognition) {
    activeRecognition.stop();
    activeRecognition = null;
    return;
  }

  el.voiceStatusCard.classList.remove('hidden', 'noise-alert');
  el.statusBadge.textContent = 'Listening...';
  el.liveTranscript.textContent = 'Bolein...';
  el.systemPromptText.textContent = '';
  setMicState('listening');

  activeRecognition = startListening({
    langMode: state.language,
    onResult: ({ transcript, isFinal }) => {
      el.liveTranscript.textContent = `“${transcript}”`;
      if (isFinal) {
        activeRecognition = null;
        handleFinalTranscript(transcript);
      }
    },
    onLowConfidence: (transcript) => {
      activeRecognition = null;
      handleNoiseDetected(transcript);
    },
    onError: (errMsg) => {
      activeRecognition = null;
      setMicState('idle');
      showToast(`Mic: ${errMsg}`);
    },
    onEnd: () => {
      activeRecognition = null;
      if (currentMode === 'IDLE') setMicState('idle');
    }
  });
}

// Event Listeners
el.langPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    state.language = pill.dataset.lang;
    saveStore(state);
    renderHeaderAndLang();
    showToast(`Voice mode: ${pill.textContent.trim()}`);
  });
});

el.tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    renderLedgerList();
  });
});

el.ledgerSearch.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderLedgerList();
});

el.btnAbout.addEventListener('click', () => {
  el.aboutModal.classList.remove('hidden');
});

el.btnCloseAbout.addEventListener('click', () => {
  el.aboutModal.classList.add('hidden');
});

el.aboutModal.addEventListener('click', (e) => {
  if (e.target === el.aboutModal) el.aboutModal.classList.add('hidden');
});

el.btnResetDemo.addEventListener('click', () => {
  stopSpeaking();
  state = resetStore();
  pendingDraft = null;
  currentMode = 'IDLE';
  hideAllCards();
  renderHeaderAndLang();
  renderLedgerList();
  setMicState('idle');
  showToast('Demo data reset');
});

el.btnCancelVoice.addEventListener('click', () => {
  if (activeRecognition) activeRecognition.stop();
  stopSpeaking();
  currentMode = 'IDLE';
  hideAllCards();
  setMicState('idle');
});

el.btnConfirmEntry.addEventListener('click', confirmAndSavePending);

el.btnRejectEntry.addEventListener('click', () => {
  if (pendingDraft) {
    speakText('Kaunsi cheez badalni hai?', state.language);
    openEditModal(pendingDraft);
  }
});

el.btnManualEdit.addEventListener('click', () => {
  if (pendingDraft) openEditModal(pendingDraft);
});

el.btnCloseLookup.addEventListener('click', () => {
  currentMode = 'IDLE';
  hideAllCards();
  setMicState('idle');
});

el.btnCloseModal.addEventListener('click', closeEditModal);
el.btnCancelEdit.addEventListener('click', closeEditModal);

el.editForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const updated = {
    ...(pendingDraft || {}),
    entry_type: el.editType.value,
    customer_name: el.editCustomer.value.trim() || null,
    amount: el.editAmount.value ? Number(el.editAmount.value) : null,
    item_name: el.editItem.value.trim() || null,
    quantity_or_stock_left: el.editQty.value ? Number(el.editQty.value) : null,
    uncertainFields: []
  };
  closeEditModal();
  showConfirmCard(updated);
});

// Tap OR Hold Mic Gesture
el.btnMic.addEventListener('pointerdown', () => {
  isHoldGesture = false;
  holdTimer = setTimeout(() => {
    isHoldGesture = true;
    if (!activeRecognition) beginVoiceCapture();
  }, 320);
});

el.btnMic.addEventListener('pointerup', () => {
  clearTimeout(holdTimer);
  if (isHoldGesture && activeRecognition) {
    activeRecognition.stop();
  } else if (!isHoldGesture) {
    beginVoiceCapture();
  }
});

// Demo Simulator Chips & Manual Text Input
el.simChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    stopSpeaking();
    if (chip.dataset.noise === 'true') {
      handleNoiseDetected('...krrshh... 300 ...');
      return;
    }
    const text = chip.dataset.text;
    el.voiceStatusCard.classList.remove('hidden', 'noise-alert');
    el.statusBadge.textContent = 'Simulated Voice';
    el.liveTranscript.textContent = `“${text}”`;
    el.systemPromptText.textContent = '';
    handleFinalTranscript(text);
  });
});

el.manualVoiceForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = el.manualVoiceInput.value.trim();
  if (!text) return;
  el.manualVoiceInput.value = '';
  el.voiceStatusCard.classList.remove('hidden', 'noise-alert');
  el.statusBadge.textContent = 'Voice Input';
  el.liveTranscript.textContent = `“${text}”`;
  el.systemPromptText.textContent = '';
  handleFinalTranscript(text);
});

// Initialize
renderHeaderAndLang();
renderLedgerList();
setMicState('idle');
