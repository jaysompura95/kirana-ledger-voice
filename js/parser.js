// Hindi, Hinglish, and Regional (UP/Bhojpuri) Voice Transcript Parser

const DEVANAGARI_DIGITS = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
};

const WORD_NUMBERS = {
  shunya: 0, zero: 0,
  ek: 1, ik: 1, one: 1,
  do: 2, two: 2,
  teen: 3, tin: 3, three: 3,
  char: 4, chaar: 4, four: 4,
  paanch: 5, panch: 5, five: 5,
  chhe: 6, che: 6, chhah: 6, six: 6,
  saat: 7, sat: 7, seven: 7,
  aath: 8, ath: 8, eight: 8,
  nau: 9, no: 9, nine: 9,
  das: 10, ten: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15,
  solah: 16, satrah: 17, atharah: 18, unnis: 19,
  bees: 20, bis: 20, twenty: 20,
  pachchis: 25, pachis: 25,
  tees: 30, tis: 30, thirty: 30,
  chalis: 40, chaalis: 40, forty: 40,
  pachas: 50, pachaas: 50, fifty: 50,
  saath: 60, sath: 60, sixty: 60,
  sattar: 70, seventy: 70,
  pachhattar: 75,
  assi: 80, eighty: 80,
  nabbe: 90, ninety: 90,
  dedh: 150,
  dhai: 250
};

const ITEM_ALIASES = [
  { keys: ['maggi', 'maggie', 'मैगी'], canonical: 'Maggi', defaultUnit: 'packet' },
  { keys: ['chini', 'cheeni', 'sugar', 'चीनी'], canonical: 'Sugar (Chini)', defaultUnit: 'kg' },
  { keys: ['namak', 'salt', 'tata salt', 'नमक'], canonical: 'Tata Salt', defaultUnit: 'packet' },
  { keys: ['doodh', 'milk', 'amul', 'दूध'], canonical: 'Amul Milk', defaultUnit: 'packet' },
  { keys: ['parle', 'parle-g', 'biscuit', 'बिस्कुट'], canonical: 'Parle-G', defaultUnit: 'packet' },
  { keys: ['aata', 'atta', 'flour', 'आटा'], canonical: 'Aata', defaultUnit: 'kg' },
  { keys: ['chawal', 'rice', 'चावल'], canonical: 'Chawal', defaultUnit: 'kg' },
  { keys: ['dal', 'daal', 'दाल'], canonical: 'Toor Dal', defaultUnit: 'kg' },
  { keys: ['tel', 'oil', 'तेल'], canonical: 'Mustard Oil', defaultUnit: 'bottle' },
  { keys: ['chai', 'tea', 'चाय'], canonical: 'Chai Patti', defaultUnit: 'packet' }
];

const HONORIFICS = ['bhai', 'bhaiya', 'bhayya', 'ji', 'didi', 'behen', 'uncle', 'aunty', 'sahab', 'babu', 'kaka'];

/**
 * Convert Devanagari digits and basic spoken Hindi/Hinglish number phrases to digits.
 * E.g. "teen sau pachas" -> "350", "paanch kilo" -> "5 kilo"
 */
export function normalizeSpokenNumbers(text) {
  let out = text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);

  const tokens = out.split(/\s+/);
  const result = [];
  let i = 0;

  while (i < tokens.length) {
    const clean = tokens[i].toLowerCase().replace(/[.,!?]/g, '');

    // Handle "dedh sau" (150), "dhai sau" (250)
    if ((clean === 'dedh' || clean === 'dhai') && tokens[i + 1]?.toLowerCase().startsWith('sau')) {
      result.push(String(WORD_NUMBERS[clean]));
      i += 2;
      continue;
    }

    // Handle "<num> hazar [<num> sau] [<num>]" or "<num> sau [<num>]"
    const val = WORD_NUMBERS[clean];
    if (val !== undefined) {
      let total = val;
      let consumed = 1;

      const next1 = tokens[i + 1]?.toLowerCase().replace(/[.,!?]/g, '');
      if (next1 === 'hazar' || next1 === 'hazaar' || next1 === 'thousand') {
        total = val * 1000;
        consumed = 2;
        const next2 = WORD_NUMBERS[tokens[i + 2]?.toLowerCase().replace(/[.,!?]/g, '')];
        const next3 = tokens[i + 3]?.toLowerCase().replace(/[.,!?]/g, '');
        if (next2 !== undefined && (next3 === 'sau' || next3 === 'hundred')) {
          total += next2 * 100;
          consumed = 4;
          const next4 = WORD_NUMBERS[tokens[i + 4]?.toLowerCase().replace(/[.,!?]/g, '')];
          if (next4 !== undefined && next4 < 100) {
            total += next4;
            consumed = 5;
          }
        } else if (next2 !== undefined && next2 < 1000) {
          total += next2;
          consumed = 3;
        }
      } else if (next1 === 'sau' || next1 === 'so' || next1 === 'hundred') {
        total = val * 100;
        consumed = 2;
        const next2 = WORD_NUMBERS[tokens[i + 2]?.toLowerCase().replace(/[.,!?]/g, '')];
        if (next2 !== undefined && next2 < 100) {
          total += next2;
          consumed = 3;
        }
      }

      result.push(String(total));
      i += consumed;
      continue;
    }

    if (clean === 'sau' || clean === 'so') {
      const next = WORD_NUMBERS[tokens[i + 1]?.toLowerCase().replace(/[.,!?]/g, '')];
      if (next !== undefined && next < 100) {
        result.push(String(100 + next));
        i += 2;
      } else {
        result.push('100');
        i += 1;
      }
      continue;
    }

    result.push(tokens[i]);
    i += 1;
  }

  return result.join(' ');
}

export function isConfirmationIntent(text) {
  const t = text.toLowerCase().trim();
  return /\b(haan|ha|han|sahi hai|sahi|theek hai|thik hai|save karo|save|ok|yes|ji|kar do|karo|bilkul)\b/.test(t);
}

export function isRejectionIntent(text) {
  const t = text.toLowerCase().trim();
  return /\b(nahi|nahin|na|galat|badlo|change|ruko|cancel|mat karo|no)\b/.test(t);
}

function extractItemAndStock(normalizedLower) {
  let item = null;
  for (const entry of ITEM_ALIASES) {
    if (entry.keys.some((k) => normalizedLower.includes(k))) {
      item = entry;
      break;
    }
  }
  if (!item) return null;

  // Look for number near item or stock phrase
  const stockClauseMatch = normalizedLower.match(/(?:aur\s+)?(\d+)\s*(?:packet|pkt|packets|kg|kilo|bottle|piece|pcs)?\s*(?:[a-z\s]*?)(?:bachi|bacha|bachal|stock|left|hai|ba)?/);
  let qty = null;

  // Prefer number right before item name or right after item name
  for (const key of item.keys) {
    const beforeRe = new RegExp(`(\\d+)\\s*(?:packet|pkt|packets|kg|kilo|bottle|piece|pcs)?\\s*${key}`);
    const afterRe = new RegExp(`${key}\\s*(\\d+)\\s*(?:packet|pkt|packets|kg|kilo|bottle|piece|pcs)?`);
    const m1 = normalizedLower.match(beforeRe);
    const m2 = normalizedLower.match(afterRe);
    if (m1) {
      qty = Number(m1[1]);
      break;
    }
    if (m2) {
      qty = Number(m2[1]);
      break;
    }
  }

  if (qty === null && stockClauseMatch && normalizedLower.includes('bach')) {
    qty = Number(stockClauseMatch[1]);
  }

  return {
    item_name: item.canonical,
    quantity_or_stock_left: qty,
    unit: item.defaultUnit
  };
}

function extractAmount(normalizedLower, stockQty) {
  // Prefer explicit currency context: "<num> rupaye / rupaiya / rs / rupees"
  const currencyMatch = normalizedLower.match(/(\d+)\s*(?:rupaye|rupaiya|rupiya|rupees|rs|₹)/);
  if (currencyMatch) return Number(currencyMatch[1]);

  // Otherwise look for numbers before udhar / de diye / jama / likh
  const actionMatch = normalizedLower.match(/(\d+)\s*(?:udhar|udhaar|credit|de diye|de diya|de dihin|jama|wapas|likh)/);
  if (actionMatch) return Number(actionMatch[1]);

  // Fallback: first number that isn't the stock quantity
  const allNums = [...normalizedLower.matchAll(/\b(\d+)\b/g)].map((m) => Number(m[1]));
  if (allNums.length === 1 && stockQty !== null && allNums[0] === stockQty && normalizedLower.includes('bach')) {
    return null;
  }
  return allNums.length > 0 ? allNums[0] : null;
}

function matchCustomer(rawText, knownCustomers) {
  const cleaned = rawText
    .toLowerCase()
    .replace(/[.,!?]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !HONORIFICS.includes(w));

  // Direct full-name match first
  const joined = cleaned.join(' ');
  const exactFull = knownCustomers.filter((c) => joined.includes(c.name.toLowerCase()));
  if (exactFull.length === 1) {
    return { customer_name: exactFull[0].name, ambiguous: null };
  }

  // First-name / partial match
  const partialMatches = knownCustomers.filter((c) => {
    const parts = c.name.toLowerCase().split(/\s+/);
    return parts.some((p) => p.length >= 3 && cleaned.includes(p));
  });

  if (partialMatches.length === 1) {
    return { customer_name: partialMatches[0].name, ambiguous: null };
  }
  if (partialMatches.length > 1) {
    return {
      customer_name: null,
      ambiguous: partialMatches.map((c) => c.name)
    };
  }

  // New customer heuristic: words before "ke", "ka", "ki", "ne", "ko"
  const nameMatch = rawText.match(/^([A-Za-z\u0900-\u097F]+(?:\s+[A-Za-z\u0900-\u097F]+){0,2}?)\s+(?:bhai|bhaiya|ji|didi)?\s*(?:ke|ka|ki|ne|ko)\b/i);
  if (nameMatch) {
    const candidate = nameMatch[1]
      .split(/\s+/)
      .filter((w) => !HONORIFICS.includes(w.toLowerCase()))
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    if (candidate) return { customer_name: candidate, ambiguous: null };
  }

  return { customer_name: null, ambiguous: null };
}

/**
 * Parse a voice transcript into a structured KiranaLedger intent & fields.
 */
export function parseVoiceUtterance(rawText, knownCustomers = []) {
  const normalized = normalizeSpokenNumbers(rawText.trim());
  const lower = normalized.toLowerCase();

  const isLookup = /\b(kitna baaki|kitna baki|hisaab|hisab|balance|baaki ba|baki ba|kitna hua|batao)\b/.test(lower);
  const isPayment = /\b(de diye|de diya|de dihin|diya|diye|jama|wapas|paid|payment|chuka)\b/.test(lower);
  const isCredit = /\b(udhar|udhaar|credit|likh lo|likh da|likho|khata)\b/.test(lower);
  const hasStockPhrase = /\b(bachi|bacha|bachal|stock|packet|pkt|kilo|kg|bottle)\b/.test(lower);

  const stockInfo = extractItemAndStock(lower);
  const amount = extractAmount(lower, stockInfo?.quantity_or_stock_left ?? null);
  const customerMatch = matchCustomer(normalized, knownCustomers);

  let entry_type = 'credit';
  if (isLookup) entry_type = 'lookup';
  else if (isPayment) entry_type = 'payment';
  else if (isCredit) entry_type = 'credit';
  else if (hasStockPhrase && !amount) entry_type = 'stock';

  const uncertainFields = [];
  if (customerMatch.ambiguous) {
    uncertainFields.push('customer_ambiguous');
  } else if (entry_type !== 'stock' && !customerMatch.customer_name) {
    uncertainFields.push('customer_missing');
  }

  if ((entry_type === 'credit' || entry_type === 'payment') && (amount === null || Number.isNaN(amount) || amount <= 0)) {
    uncertainFields.push('amount_missing');
  }

  if (entry_type === 'stock' && (!stockInfo || stockInfo.quantity_or_stock_left === null)) {
    uncertainFields.push('stock_unclear');
  }

  return {
    rawText,
    normalizedText: normalized,
    entry_type,
    customer_name: customerMatch.customer_name,
    ambiguousCustomers: customerMatch.ambiguous,
    amount,
    item_name: stockInfo?.item_name ?? null,
    quantity_or_stock_left: stockInfo?.quantity_or_stock_left ?? null,
    unit: stockInfo?.unit ?? 'packet',
    uncertainFields
  };
}
