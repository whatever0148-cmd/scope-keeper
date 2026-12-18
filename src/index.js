import Resolver from '@forge/resolver';
import { validateRequests, addRound, setStatus, gate, moneySummary, STATUS, parsePriceList } from './core/scope.js';
import { getContract, saveContract, getRecord, saveRecord, projectOf } from './store.js';
import { latestComment, createChangeOrder } from './jira.js';

const issueFrom = (payload) => {
  const ctx = (payload && payload.context) || {};
  return (payload && payload.issueKey) || (ctx.jira && ctx.jira.issueKey) || ctx.issueKey || null;
};
const need = (v, what) => { if (!v) throw new Error(`${what} is required. Open a Jira work item or pass ${what}.`); return v; };

async function status(issueKey) {
  const contract = await getContract(projectOf(issueKey));
  const record = await getRecord(issueKey);
  return { issueKey, contract, record, gate: gate(record, contract), money: moneySummary(record), priceList: parsePriceList(contract.priceList) };
}

// ---------- Rovo actions ----------
export async function getBrief(payload) {
  const issueKey = issueFrom(payload);
  const projectKey = payload.projectKey || (payload.context && payload.context.jira && payload.context.jira.projectKey) || projectOf(issueKey);
  need(projectKey, 'projectKey');
  const c = await getContract(projectKey);
  if (!c.briefText) return { projectKey, error: 'No brief saved yet. Ask a project admin to fill in Project settings > Scope Keeper.' };
  return { projectKey, brief: c.briefText, roundsIncluded: c.roundsIncluded, priceList: c.priceList, currency: c.currency };
}

export async function getLatestFeedback(payload) {
  const issueKey = need(issueFrom(payload), 'issueKey');
  const c = await latestComment(issueKey);
  return c ? { issueKey, ...c } : { issueKey, error: 'This work item has no comments.' };
}

export async function recordChangeRequests(payload) {
  const issueKey = need(issueFrom(payload), 'issueKey');
  let requests;
  try { requests = JSON.parse(payload.requestsJson); } catch (e) { return { ok: false, error: 'requestsJson must be valid JSON: an array of {text, label, briefQuote}.' }; }
  const contract = await getContract(projectOf(issueKey));
  if (!contract.briefText) return { ok: false, error: 'No brief saved for this project.' };
  const { accepted, rejected } = validateRequests(requests, contract);
  if (rejected.length && !accepted.length) {
    return { ok: false, recorded: 0, rejected, instruction: 'Nothing was saved. Fix the rejected items (quote the brief exactly, or label unclear) and call again with all items.' };
  }
  if (rejected.length) {
    return { ok: false, recorded: 0, rejected, instruction: 'Nothing was saved, so the round count stays correct. Fix the rejected items and call again with ALL items of this feedback.' };
  }
  const { record, round, overLimit } = addRound(await getRecord(issueKey), accepted, contract);
  await saveRecord(issueKey, record);
  const g = gate(record, contract);
  return {
    ok: true, issueKey, round, roundsIncluded: contract.roundsIncluded, overLimit,
    recorded: record.requests.filter(r => r.round === round).map(r => ({ id: r.id, text: r.text, label: r.label, briefQuote: r.briefQuote, price: r.price, priceItem: r.priceItem })),
    gate: g.summary
  };
}

export async function draftChangeOrder(payload) {
  const issueKey = need(issueFrom(payload), 'issueKey');
  const requestId = need(payload.requestId, 'requestId');
  const contract = await getContract(projectOf(issueKey));
  let record = await getRecord(issueKey);
  const req = record.requests.find(r => r.id === requestId);
  if (!req) return { ok: false, error: `No request ${requestId} on ${issueKey}.` };
  if (req.label !== 'out_of_scope') return { ok: false, error: `${requestId} is ${req.label}, not out of scope. Change orders are only for extras.` };
  if (req.changeOrderKey) return { ok: true, already: true, changeOrderKey: req.changeOrderKey };
  const key = await createChangeOrder({ projectKey: projectOf(issueKey), parentKey: issueKey, request: req, price: req.price, currency: contract.currency });
  record = setStatus(record, requestId, STATUS.CO_DRAFTED, { changeOrderKey: key });
  await saveRecord(issueKey, record);
  return { ok: true, changeOrderKey: key, price: req.price, currency: contract.currency, note: 'Drafted only. The client still has to approve it.' };
}

export async function getRoundStatus(payload) {
  const issueKey = need(issueFrom(payload), 'issueKey');
  const s = await status(issueKey);
  return { issueKey, roundsUsed: s.gate.roundsUsed, roundsIncluded: s.gate.roundsIncluded, gate: s.gate.summary, money: s.money, requests: s.record.requests.map(r => ({ id: r.id, round: r.round, text: r.text, label: r.label, status: r.status, price: r.price, changeOrderKey: r.changeOrderKey })) };
}

// ---------- Workflow validator ----------
export async function validateDelivery(args) {
  const issueKey = args && args.issue && args.issue.key;
  if (!issueKey) return { result: true };
  const contract = await getContract(projectOf(issueKey));
  const g = gate(await getRecord(issueKey), contract);
  return g.pass ? { result: true } : { result: false, errorMessage: `Scope Keeper: ${g.summary} Open the Scope Keeper panel on ${issueKey}.` };
}

// ---------- UI resolvers ----------
const resolver = new Resolver();
resolver.define('getPanel', async ({ context }) => status(context.extension.issue.key));
resolver.define('setRequestStatus', async ({ payload, context }) => {
  const issueKey = context.extension.issue.key;
  const allowed = [STATUS.OPEN, STATUS.FIXED, STATUS.CO_ACCEPTED, STATUS.DECLINED, STATUS.NEEDS_CO];
  if (!allowed.includes(payload.status)) throw new Error('Status not allowed from the panel');
  await saveRecord(issueKey, setStatus(await getRecord(issueKey), payload.requestId, payload.status));
  return status(issueKey);
});
resolver.define('resolveUnclear', async ({ payload, context }) => {
  // Client answered an unclear request: becomes a fix or an extra.
  const issueKey = context.extension.issue.key;
  const rec = await getRecord(issueKey);
  const r = rec.requests.find(x => x.id === payload.requestId);
  if (!r || r.label !== 'unclear') throw new Error('Not an unclear request');
  const label = payload.asExtra ? 'out_of_scope' : 'in_scope';
  await saveRecord(issueKey, setStatus(rec, r.id, payload.asExtra ? STATUS.NEEDS_CO : STATUS.OPEN, { label, briefQuote: '(resolved by the team after asking the client)' }));
  return status(issueKey);
});
resolver.define('draftChangeOrder', async ({ payload, context }) => {
  const issueKey = context.extension.issue.key;
  await draftChangeOrder({ issueKey, requestId: payload.requestId });
  return status(issueKey);
});
resolver.define('getContract', async ({ context }) => getContract(context.extension.project.key));
resolver.define('saveContract', async ({ payload, context }) => saveContract(context.extension.project.key, payload));
resolver.define('resetIssue', async ({ context }) => {
  const issueKey = context.extension.issue.key;
  await saveRecord(issueKey, { rounds: [], requests: [] });
  return status(issueKey);
});
export const handler = resolver.getDefinitions();
