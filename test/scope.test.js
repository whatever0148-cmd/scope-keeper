import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteIsInBrief, parsePriceList, priceFor, validateRequests, addRound, setStatus, gate, moneySummary, STATUS } from '../src/core/scope.js';

const contract = {
  briefText: `Deliverable: one 30-second 16:9 promo video for the spring launch.
Style: bright, cinematic, upbeat music from the stock library.
Includes: AI-generated product shots, logo animation at the end, English captions.
Not included: vertical cuts, voice-over, extra languages.`,
  roundsIncluded: 2,
  priceList: `9:16 vertical cut: 30\nVoice-over: 40\nExtra language captions = $15\nExtra revision round: 25`
};

test('real quotes pass, invented ones fail', () => {
  assert.equal(quoteIsInBrief('one 30-second 16:9 promo video', contract.briefText), true);
  assert.equal(quoteIsInBrief('“Not included: vertical cuts”', contract.briefText), true);
  assert.equal(quoteIsInBrief('includes a vertical TikTok version', contract.briefText), false);
  assert.equal(quoteIsInBrief('16:9', contract.briefText), false, 'too short to count');
});

test('price list parses and matches', () => {
  const pl = parsePriceList(contract.priceList);
  assert.equal(pl.length, 4);
  assert.deepEqual(priceFor('Can you also make a 9:16 vertical cut for TikTok?', pl), { item: '9:16 vertical cut', price: 30 });
  assert.equal(priceFor('Make the logo bigger', pl), null);
});

test('validator rejects invented quotes and bad labels', () => {
  const { accepted, rejected } = validateRequests([
    { text: 'Make the music more upbeat', label: 'in_scope', briefQuote: 'upbeat music from the stock library' },
    { text: 'Add a vertical TikTok cut', label: 'out_of_scope', briefQuote: 'Not included: vertical cuts' },
    { text: 'Add Urdu captions', label: 'out_of_scope', briefQuote: 'captions in all languages included' },
    { text: 'Something', label: 'maybe' },
    { text: 'Can it feel more premium?', label: 'unclear' }
  ], contract);
  assert.equal(accepted.length, 3);
  assert.equal(rejected.length, 2);
  assert.match(rejected[0].reason, /not an exact quote/);
});

test('rounds, gate and money', () => {
  const v = validateRequests([
    { text: 'Make the music more upbeat', label: 'in_scope', briefQuote: 'upbeat music from the stock library' },
    { text: 'Add a 9:16 vertical cut for TikTok', label: 'out_of_scope', briefQuote: 'Not included: vertical cuts' }
  ], contract).accepted;
  let { record, round, overLimit } = addRound(null, v, contract);
  assert.equal(round, 1); assert.equal(overLimit, false);
  let g = gate(record, contract);
  assert.equal(g.pass, false);
  assert.equal(g.reasons.length, 2);
  record = setStatus(record, 'R1-1', STATUS.FIXED);
  record = setStatus(record, 'R1-2', STATUS.CO_ACCEPTED, { changeOrderKey: 'ACME-9' });
  g = gate(record, contract);
  assert.equal(g.pass, true);
  ({ record } = addRound(record, [], contract));
  ({ record, overLimit } = addRound(record, [], contract));
  assert.equal(overLimit, true);
  const m = moneySummary(record);
  assert.equal(m.extrasValue, 30);
  assert.equal(m.extraRoundsValue, 25);
  assert.equal(m.total, 55);
});
