import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, Label, TextArea, Textfield, Stack, Text, SectionMessage, Heading, RequiredAsterisk, HelperMessage, Inline } from '@forge/react';
import { invoke } from '@forge/bridge';

// Controlled fields: the saved brief is the starting value, so a save keeps every field the user didn't touch.
const App = () => {
  const [c, setC] = useState(null);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState(null);
  useEffect(() => { invoke('getContract').then((x) => { setC(x); setDraft({ ...x, roundsIncluded: String(x.roundsIncluded) }); }); }, []);
  if (!draft) return <Text>Loading…</Text>;
  const field = (name) => ({ value: draft[name] ?? '', onChange: (e) => { const v = e?.target?.value ?? ''; setDraft((d) => ({ ...d, [name]: v })); setStatus(null); } });
  const save = async () => {
    if (!String(draft.briefText || '').trim()) { setStatus('empty'); return; }
    const out = await invoke('saveContract', { ...c, ...draft });
    setC(out);
    setDraft({ ...out, roundsIncluded: String(out.roundsIncluded) });
    setStatus('saved');
  };
  return (
    <Stack space="space.200">
      <Heading size="medium">Scope Keeper: the agreed brief</Heading>
      <Text>Scope Keeper checks every client request against this brief. Paste the signed brief or statement of work exactly as agreed, because it quotes it word for word.</Text>
      <Stack space="space.100">
        <Label labelFor="sk-brief">Brief <RequiredAsterisk /></Label>
        <TextArea id="sk-brief" {...field('briefText')} minimumRows={10} />
        <Label labelFor="sk-rounds">Revision rounds included</Label>
        <Textfield id="sk-rounds" type="number" {...field('roundsIncluded')} />
        <Label labelFor="sk-prices">Price list for extras</Label>
        <TextArea id="sk-prices" {...field('priceList')} minimumRows={5} />
        <HelperMessage>One item per line, like "9:16 vertical cut: 30". Add "Extra revision round: 25" to price rounds over the limit.</HelperMessage>
        <Label labelFor="sk-currency">Currency</Label>
        <Textfield id="sk-currency" {...field('currency')} />
      </Stack>
      <Inline><Button appearance="primary" onClick={save}>Save brief</Button></Inline>
      {status === 'saved' && <SectionMessage appearance="success"><Text>Saved. Scope Keeper now uses this brief for every work item in this project, with {String(c.roundsIncluded)} revision rounds included.</Text></SectionMessage>}
      {status === 'empty' && <SectionMessage appearance="error"><Text>Paste the brief before saving, because Scope Keeper checks every request against it.</Text></SectionMessage>}
    </Stack>
  );
};
ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
