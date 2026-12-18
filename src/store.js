import { kvs } from '@forge/kvs';

export const DEFAULT_CONTRACT = { briefText: '', roundsIncluded: 2, priceList: '', currency: 'USD' };
const cKey = p => `contract:${p}`;
const iKey = i => `issue:${i}`;

export const projectOf = issueKey => String(issueKey || '').split('-')[0];

export async function getContract(projectKey) {
  return { ...DEFAULT_CONTRACT, ...((await kvs.get(cKey(projectKey))) || {}) };
}
export async function saveContract(projectKey, c) {
  const clean = {
    briefText: String(c.briefText || '').slice(0, 20000),
    roundsIncluded: Math.max(0, parseInt(c.roundsIncluded, 10) || 0),
    priceList: String(c.priceList || '').slice(0, 5000),
    currency: String(c.currency || 'USD').slice(0, 8)
  };
  await kvs.set(cKey(projectKey), clean);
  return clean;
}
export async function getRecord(issueKey) {
  return (await kvs.get(iKey(issueKey))) || { rounds: [], requests: [] };
}
export async function saveRecord(issueKey, rec) {
  await kvs.set(iKey(issueKey), rec);
  return rec;
}
