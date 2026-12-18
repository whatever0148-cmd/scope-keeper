// Scope Keeper core: pure, deterministic logic. The model judges words;
// this file checks the facts (quotes, rounds, prices, the gate).

export const LABELS = ['in_scope', 'out_of_scope', 'unclear'];
export const STATUS = {
  OPEN: 'open',                 // in-scope fix not done yet
  FIXED: 'fixed',               // in-scope fix done
  NEEDS_CO: 'needs_change_order', // out of scope, no change order yet
  CO_DRAFTED: 'change_order_drafted',
  CO_ACCEPTED: 'change_order_accepted',
  DECLINED: 'declined_by_client', // client dropped the extra ask
  NEEDS_ANSWER: 'needs_answer'    // unclear: ask the client
};

// Normalise text for quote matching: case, curly quotes, dashes, whitespace.
export function normalise(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

// A brief quote is valid only if it is a real substring of the stored brief
// and long enough to mean something (>= 3 words).
export function quoteIsInBrief(quote, briefText) {
  const q = normalise(quote).replace(/^["'\s]+|["'\s.]+$/g, '');
  if (q.split(' ').filter(Boolean).length < 3) return false;
  return normalise(briefText).includes(q);
}

// Parse a price list written one item per line: "9:16 vertical cut: 30"
// or "Extra revision round = $25". Returns [{item, price, keywords}].
export function parsePriceList(text) {
  const out = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(.*?)[\s]*[:=\-]\s*\$?\s*(\d+(?:\.\d+)?)\s*\$?\s*$/);
    if (!m) continue;
    const item = m[1].trim();
    out.push({ item, price: Number(m[2]), keywords: keywordsOf(item) });
  }
  return out;
}

const STOP = new Set(['a','an','the','and','or','of','to','for','per','each','extra','add','new','with','in','on','one','more']);
export function keywordsOf(s) {
  return normalise(s).replace(/[^a-z0-9: ]/g, ' ').split(' ')
    .filter(w => w && !STOP.has(w));
}

// Pick a price for an out-of-scope request from the price list by keyword
// overlap. Returns {item, price} or null ("quote needed").
export function priceFor(requestText, priceList) {
  const words = new Set(keywordsOf(requestText));
  let best = null;
  for (const p of priceList) {
    const hits = p.keywords.filter(k => words.has(k)).length;
    if (hits === 0) continue;
    const score = hits / p.keywords.length;
    if (!best || score > best.score) best = { item: p.item, price: p.price, score };
  }
  return best && best.score >= 0.5 ? { item: best.item, price: best.price } : null;
}

// Validate requests proposed by the agent. Returns {accepted, rejected}.
export function validateRequests(requests, contract) {
  const accepted = [];
  const rejected = [];
  if (!Array.isArray(requests)) {
    return { accepted, rejected: [{ request: requests, reason: 'requests must be a JSON array' }] };
  }
  requests.forEach((r, i) => {
    const text = String(r && r.text || '').trim();
    const label = r && r.label;
    const quote = r && (r.briefQuote || r.brief_quote || '');
    if (!text) return rejected.push({ index: i, reason: 'empty request text' });
    if (!LABELS.includes(label)) return rejected.push({ index: i, text, reason: `label must be one of ${LABELS.join(', ')}` });
    if (label !== 'unclear' && !quoteIsInBrief(quote, contract.briefText)) {
      return rejected.push({ index: i, text, reason: 'briefQuote is not an exact quote from the brief (copy at least 3 words verbatim, or label it unclear)' });
    }
    accepted.push({ text, label, briefQuote: label === 'unclear' ? '' : String(quote).trim() });
  });
  return { accepted, rejected };
}

// Add a validated round of feedback to an issue's record.
// Round counting is code: every recorded batch of client feedback is one round.
export function addRound(record, accepted, contract, now = new Date().toISOString()) {
  const rec = record ? structuredClone(record) : { rounds: [], requests: [] };
  const roundNo = rec.rounds.length + 1;
  const overLimit = roundNo > Number(contract.roundsIncluded || 0);
  const priceList = parsePriceList(contract.priceList);
  const extraRound = priceList.find(p => /round|revision/i.test(p.item)) || null;
  rec.rounds.push({ round: roundNo, at: now, overLimit, extraRoundPrice: overLimit && extraRound ? extraRound.price : null });
  accepted.forEach((a, j) => {
    const id = `R${roundNo}-${j + 1}`;
    let status = STATUS.NEEDS_ANSWER;
    let price = null;
    let priceItem = null;
    if (a.label === 'in_scope') status = STATUS.OPEN;
    if (a.label === 'out_of_scope') {
      status = STATUS.NEEDS_CO;
      const p = priceFor(a.text, priceList);
      if (p) { price = p.price; priceItem = p.item; }
    }
    rec.requests.push({ id, round: roundNo, text: a.text, label: a.label, briefQuote: a.briefQuote, status, price, priceItem, changeOrderKey: null });
  });
  return { record: rec, round: roundNo, overLimit };
}

export function setStatus(record, requestId, status, extra = {}) {
  const rec = structuredClone(record);
  const r = rec.requests.find(x => x.id === requestId);
  if (!r) throw new Error(`No request ${requestId}`);
  if (!Object.values(STATUS).includes(status)) throw new Error(`Bad status ${status}`);
  Object.assign(r, extra, { status });
  return rec;
}

// The delivery gate. Pure function of the record.
export function gate(record, contract) {
  const reasons = [];
  if (!record || !record.requests) return { pass: true, reasons, summary: 'No tracked feedback.' };
  const open = record.requests.filter(r => r.status === STATUS.OPEN);
  const noCo = record.requests.filter(r => [STATUS.NEEDS_CO, STATUS.CO_DRAFTED].includes(r.status));
  const unanswered = record.requests.filter(r => r.status === STATUS.NEEDS_ANSWER);
  if (open.length) reasons.push(`${open.length} in-scope fix${open.length > 1 ? 'es' : ''} still open`);
  if (noCo.length) reasons.push(`${noCo.length} extra${noCo.length > 1 ? 's' : ''} need${noCo.length > 1 ? '' : 's'} an accepted change order`);
  if (unanswered.length) reasons.push(`${unanswered.length} unclear request${unanswered.length > 1 ? 's' : ''} need${unanswered.length > 1 ? '' : 's'} the client's answer`);
  const over = (record.rounds || []).filter(r => r.overLimit);
  const roundsIncluded = Number(contract && contract.roundsIncluded || 0);
  return {
    pass: reasons.length === 0,
    reasons,
    roundsUsed: (record.rounds || []).length,
    roundsIncluded,
    roundsOver: over.length,
    summary: reasons.length ? `Blocked: ${reasons.join('; ')}.` : 'Ready to deliver.'
  };
}

// Money protected: priced extras that went through a change order or are pending one.
export function moneySummary(record) {
  const reqs = (record && record.requests) || [];
  const extras = reqs.filter(r => r.label === 'out_of_scope');
  const priced = extras.filter(r => typeof r.price === 'number');
  const total = priced.reduce((s, r) => s + r.price, 0);
  const rounds = ((record && record.rounds) || []).filter(r => r.overLimit && typeof r.extraRoundPrice === 'number');
  const roundMoney = rounds.reduce((s, r) => s + r.extraRoundPrice, 0);
  return { extras: extras.length, priced: priced.length, extrasValue: total, extraRoundsValue: roundMoney, total: total + roundMoney };
}
