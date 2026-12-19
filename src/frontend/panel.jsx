import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Heading, Inline, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Text, Strong } from '@forge/react';
import { invoke } from '@forge/bridge';

const LABEL_LOZENGE = {
  in_scope: { appearance: 'success', text: 'In scope' },
  out_of_scope: { appearance: 'removed', text: 'Out of scope' },
  unclear: { appearance: 'moved', text: 'Unclear' }
};
const STATUS_TEXT = {
  open: 'Fix open', fixed: 'Fixed', needs_change_order: 'Needs change order',
  change_order_drafted: 'Change order drafted', change_order_accepted: 'Change order accepted',
  declined_by_client: 'Client dropped it', needs_answer: 'Ask the client'
};

function Request({ r, act, currency }) {
  const lz = LABEL_LOZENGE[r.label];
  return (
    <Box padding="space.100" backgroundColor="color.background.neutral.subtle">
      <Stack space="space.050">
        <Inline space="space.100" alignBlock="center">
          <Text><Strong>{r.id}</Strong></Text>
          <Lozenge appearance={lz.appearance}>{lz.text}</Lozenge>
          <Lozenge>{STATUS_TEXT[r.status]}</Lozenge>
          {r.label === 'out_of_scope' && (
            <Lozenge appearance="inprogress">{typeof r.price === 'number' ? `${r.price} ${currency}` : 'Quote needed'}</Lozenge>
          )}
        </Inline>
        <Text>{r.text}</Text>
        {r.briefQuote ? <Text size="small">Brief: "{r.briefQuote}"</Text> : null}
        {r.decidedWithClient ? <Text size="small">Decided after asking the client.</Text> : null}
        {r.changeOrderKey ? <Text size="small">Change order: {r.changeOrderKey}</Text> : null}
        <Inline space="space.100">
          {r.status === 'open' && <Button spacing="compact" onClick={() => act('setRequestStatus', { requestId: r.id, status: 'fixed' })}>Mark fixed</Button>}
          {r.status === 'fixed' && <Button spacing="compact" appearance="subtle" onClick={() => act('setRequestStatus', { requestId: r.id, status: 'open' })}>Reopen</Button>}
          {r.status === 'needs_change_order' && <Button spacing="compact" appearance="primary" onClick={() => act('draftChangeOrder', { requestId: r.id })}>Draft change order</Button>}
          {['needs_change_order', 'change_order_drafted'].includes(r.status) && <Button spacing="compact" onClick={() => act('setRequestStatus', { requestId: r.id, status: 'change_order_accepted' })}>Client accepted</Button>}
          {['needs_change_order', 'change_order_drafted'].includes(r.status) && <Button spacing="compact" appearance="subtle" onClick={() => act('setRequestStatus', { requestId: r.id, status: 'declined_by_client' })}>Client dropped it</Button>}
          {r.status === 'needs_answer' && <Button spacing="compact" onClick={() => act('resolveUnclear', { requestId: r.id, asExtra: false })}>Client says: fix</Button>}
          {r.status === 'needs_answer' && <Button spacing="compact" onClick={() => act('resolveUnclear', { requestId: r.id, asExtra: true })}>Client says: extra</Button>}
        </Inline>
      </Stack>
    </Box>
  );
}

const App = () => {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const load = () => invoke('getPanel').then(setS).catch(e => setErr(String(e.message || e)));
  useEffect(() => { load(); }, []);
  const act = async (name, payload) => {
    setBusy(true); setErr(null);
    try { setS(await invoke(name, payload)); } catch (e) { setErr(String(e.message || e)); }
    setBusy(false);
  };
  if (!s) return err ? <SectionMessage appearance="error"><Text>{err}</Text></SectionMessage> : <Spinner label="Loading Scope Keeper" />;
  if (!s.contract.briefText) {
    return <SectionMessage appearance="information" title="No brief yet"><Text>A project admin can add the brief, included rounds and price list in Project settings, Scope Keeper.</Text></SectionMessage>;
  }
  const { gate, money, record, contract } = s;
  const used = gate.roundsUsed, inc = gate.roundsIncluded;
  return (
    <Stack space="space.150">
      <Stack space="space.050">
        <Inline spread="space-between" alignBlock="center">
          <Heading size="small">Round {used} of {inc}</Heading>
          {gate.roundsOver > 0 && <Lozenge appearance="removed">{gate.roundsOver} over limit</Lozenge>}
        </Inline>
        <ProgressBar value={inc ? Math.min(used / inc, 1) : 0} appearance={used > inc ? 'danger' : 'default'} />
      </Stack>
      <SectionMessage appearance={gate.pass ? 'success' : 'warning'} title={gate.pass ? 'Ready to deliver' : 'Delivery blocked'}>
        <Text>{gate.pass ? 'All fixes are done and every extra has a decision.' : gate.reasons.join('. ') + '.'}</Text>
      </SectionMessage>
      {money.total > 0 && <Text>Extra work caught: <Strong>{money.total} {contract.currency}</Strong> ({money.extras} extra request{money.extras === 1 ? '' : 's'}{money.extraRoundsValue ? `, ${money.extraRoundsValue} ${contract.currency} for rounds over the limit` : ''}).</Text>}
      {record.requests.length === 0 && <Text>No feedback tracked yet. Ask the Scope Keeper agent in Rovo: "Check the client's latest comment."</Text>}
      {record.requests.slice().reverse().map(r => <Request key={r.id} r={r} act={act} currency={contract.currency} />)}
      {err && <SectionMessage appearance="error"><Text>{err}</Text></SectionMessage>}
      <Inline space="space.100">
        <Button appearance="subtle" isDisabled={busy} onClick={load}>Refresh</Button>
        {record.requests.length > 0 && (confirmReset
          ? <Button appearance="danger" isDisabled={busy} onClick={() => { setConfirmReset(false); act('resetIssue', {}); }}>Yes, clear this work item</Button>
          : <Button appearance="subtle" isDisabled={busy} onClick={() => setConfirmReset(true)}>Reset</Button>)}
      </Inline>
      {confirmReset && <Text size="small">Reset clears every tracked request and round on this work item. Change orders already created stay in Jira.</Text>}
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
