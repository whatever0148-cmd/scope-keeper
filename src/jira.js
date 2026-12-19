import api, { route } from '@forge/api';

const adf = paragraphs => ({
  type: 'doc', version: 1,
  content: paragraphs.map(t => ({ type: 'paragraph', content: [{ type: 'text', text: t }] }))
});

// ADF -> plain text (enough for comments).
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = (node.content || []).map(adfToText).join(node.type === 'doc' ? '\n' : '');
  return ['paragraph', 'heading', 'listItem'].includes(node.type) ? inner + '\n' : inner;
}

export async function latestComment(issueKey) {
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment?orderBy=-created&maxResults=1`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Could not read comments (${res.status})`);
  const body = await res.json();
  const c = (body.comments || [])[0];
  if (!c) return null;
  return { author: c.author && c.author.displayName, created: c.created, text: adfToText(c.body).trim() };
}

export async function createChangeOrder({ projectKey, parentKey, request, price, currency }) {
  const priceLine = typeof price === 'number' ? `Price: ${price} ${currency} (from the project price list).` : 'Price: quote needed (no matching item in the price list).';
  const res = await api.asApp().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { name: 'Task' },
        summary: `Change order: ${request.text}`.slice(0, 250),
        description: adf([
          `Requested in round ${request.round} on ${parentKey}: "${request.text}"`,
          request.briefQuote ? `Why it is extra: the brief says "${request.briefQuote}".` : 'Why it is extra: the client confirmed it is new work.',
          priceLine,
          'Created by Scope Keeper. Send to the client for approval before starting work.'
        ]),
        labels: ['scope-keeper', 'change-order']
      }
    })
  });
  if (!res.ok) throw new Error(`Could not create change order (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const created = await res.json();
  await api.asApp().requestJira(route`/rest/api/3/issueLink`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: { name: 'Relates' }, inwardIssue: { key: created.key }, outwardIssue: { key: parentKey } })
  }).catch(() => null);
  return created.key;
}
