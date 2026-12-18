// Scope Keeper eval. Usage:
//   node eval/run-eval.js                 -> baselines only (no network, no cost)
//   ANTHROPIC_API_KEY=... node eval/run-eval.js --llm [--model claude-sonnet-5-5]
//   Free: any OpenAI-compatible endpoint (an open model served on a free Kaggle
//   GPU with vLLM, or a free-tier API):
//   OPENAI_BASE_URL=http://localhost:8000/v1 node eval/run-eval.js --llm --openai --model Qwen/Qwen3-8B
//   (OPENAI_API_KEY is sent only if set.)
// The LLM mode sends each brief and its feedback to the model with the same
// procedure the Rovo agent follows, then grades labels and checks every quote
// against the brief with the app's own validator.
const fs = require('fs');
const path = require('path');

(async () => {
  const S = await import(path.join(__dirname, '..', 'src', 'core', 'scope.js'));
  const briefs = JSON.parse(fs.readFileSync(path.join(__dirname, 'briefs.json'), 'utf8'));
  const cases = fs.readFileSync(path.join(__dirname, 'cases.jsonl'), 'utf8')
    .trim().split('\n').map(l => JSON.parse(l));
  const args = process.argv.slice(2);
  const want = n => args.includes(n);
  const argVal = (n, d) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : d);

  // ---- baselines ---------------------------------------------------------
  const majority = () => cases.map(c => ({ id: c.id, label: 'out_of_scope', briefQuote: '' }));

  // Keyword baseline: overlap with the brief's "Not included" sentence vs its
  // "Revisions cover" sentence. It produces no quote, so it can never ground a label.
  function sectionKeywords(text, marker) {
    const sent = text.split(/(?<=\.)\s+/).find(s => s.toLowerCase().includes(marker)) || '';
    return new Set(S.keywordsOf(sent));
  }
  const keyword = () => cases.map(c => {
    const t = briefs[c.brief].briefText;
    const out = sectionKeywords(t, 'not included');
    const inn = sectionKeywords(t, 'revisions cover');
    const kw = S.keywordsOf(c.text);
    const o = kw.filter(k => out.has(k)).length;
    const i = kw.filter(k => inn.has(k)).length;
    const label = o > i ? 'out_of_scope' : i > o ? 'in_scope' : 'unclear';
    return { id: c.id, label, briefQuote: '' };
  });

  // ---- LLM run (only with --llm; free with --openai on a self-hosted open model) --
  async function callModel(model, sys, user) {
    if (want('--openai')) {
      const base = (process.env.OPENAI_BASE_URL || '').replace(/\/$/, '');
      if (!base) throw new Error('Set OPENAI_BASE_URL to use --openai.');
      const headers = { 'content-type': 'application/json' };
      if (process.env.OPENAI_API_KEY) headers.authorization = `Bearer ${process.env.OPENAI_API_KEY}`;
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST', headers,
        body: JSON.stringify({ model, temperature: 0, max_tokens: 4000,
          messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] })
      });
      if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
      const body = await res.json();
      return (body.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, '');
    }
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error('Set ANTHROPIC_API_KEY, or use --openai with OPENAI_BASE_URL. Baselines need no key.');
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 4000, system: sys, messages: [{ role: 'user', content: user }] })
    });
    if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`);
    const body = await res.json();
    return body.content.map(p => p.text || '').join('');
  }

  async function llm(model) {
    const sys = fs.readFileSync(path.join(__dirname, '..', 'static', 'prompts', 'agent-prompt.txt'), 'utf8');
    const out = [];
    for (const [bk, brief] of Object.entries(briefs)) {
      const items = cases.filter(c => c.brief === bk);
      const user = [
        'Brief (what get-brief returned):', brief.briefText,
        '', 'Client feedback, one request per line. Do not merge or split them:',
        ...items.map((c, n) => `${n + 1}. ${c.text}`),
        '', 'You have no tools in this test. Reply with ONLY the JSON array you would pass to record-change-requests, one object per numbered line, in order.'
      ].join('\n');
      const txt = await callModel(model, sys, user);
      const arr = JSON.parse(txt.slice(txt.indexOf('['), txt.lastIndexOf(']') + 1));
      items.forEach((c, n) => out.push({ id: c.id, label: (arr[n] || {}).label || 'missing', briefQuote: (arr[n] || {}).briefQuote || '' }));
    }
    return out;
  }

  // ---- scoring -----------------------------------------------------------
  function score(name, preds) {
    const byId = Object.fromEntries(preds.map(p => [p.id, p]));
    let correct = 0, leaked = 0, falseAlarm = 0, oosTotal = 0, oosCaught = 0;
    let grounded = 0, needQuote = 0, money = 0, moneyAll = 0;
    const perLabel = {};
    for (const L of S.LABELS) perLabel[L] = { tp: 0, fp: 0, fn: 0 };
    for (const c of cases) {
      const p = byId[c.id] || { label: 'missing' };
      const brief = briefs[c.brief];
      const prices = S.parsePriceList(brief.priceList);
      if (p.label === c.gold) correct++;
      for (const L of S.LABELS) {
        if (p.label === L && c.gold === L) perLabel[L].tp++;
        else if (p.label === L) perLabel[L].fp++;
        else if (c.gold === L) perLabel[L].fn++;
      }
      if (c.gold === 'out_of_scope') {
        oosTotal++;
        const hit = S.priceFor(c.text, prices);
        const price = hit && typeof hit.price === 'number' ? hit.price : 0;
        moneyAll += price;
        if (p.label === 'out_of_scope') { oosCaught++; money += price; }
        if (p.label === 'in_scope') leaked++;
      }
      if (c.gold === 'in_scope' && p.label === 'out_of_scope') falseAlarm++;
      if (p.label === 'in_scope' || p.label === 'out_of_scope') {
        needQuote++;
        if (S.quoteIsInBrief(p.briefQuote, brief.briefText)) grounded++;
      }
    }
    const f1 = L => { const { tp, fp, fn } = perLabel[L]; return tp ? (2 * tp) / (2 * tp + fp + fn) : 0; };
    return {
      name, n: cases.length,
      accuracy: correct / cases.length,
      macroF1: S.LABELS.reduce((a, L) => a + f1(L), 0) / S.LABELS.length,
      outOfScopeRecall: oosCaught / oosTotal,
      freeWorkLeaked: leaked,
      falseAlarms: falseAlarm,
      quotesGrounded: needQuote ? grounded / needQuote : null,
      moneyCaught: money, moneyAvailable: moneyAll
    };
  }

  const runs = [score('majority (always out_of_scope)', majority()), score('keyword overlap', keyword())];
  if (want('--llm')) {
    const model = argVal('--model', process.env.MODEL || 'claude-sonnet-5-5');
    runs.push(score(`LLM: ${model}`, await llm(model)));
  }
  const pct = x => (x === null ? 'n/a' : (100 * x).toFixed(0) + '%');
  console.log(`Cases: ${cases.length} across ${Object.keys(briefs).length} synthetic briefs\n`);
  console.log('| Run | Accuracy | Macro F1 | Out-of-scope caught | Free work leaked | False alarms | Quotes grounded | $ caught |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const r of runs) {
    console.log(`| ${r.name} | ${pct(r.accuracy)} | ${pct(r.macroF1)} | ${pct(r.outOfScopeRecall)} | ${r.freeWorkLeaked} | ${r.falseAlarms} | ${pct(r.quotesGrounded)} | $${r.moneyCaught} of $${r.moneyAvailable} |`);
  }
  fs.mkdirSync(path.join(__dirname, 'results'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'results', 'latest.json'), JSON.stringify(runs, null, 2));
})().catch(e => { console.error(e.message); process.exit(1); });
