import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, Form, FormSection, FormFooter, Label, TextArea, Textfield, Stack, Text, SectionMessage, Heading, useForm, RequiredAsterisk, HelperMessage } from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [c, setC] = useState(null);
  const [saved, setSaved] = useState(false);
  const { handleSubmit, register, getFieldId } = useForm();
  useEffect(() => { invoke('getContract').then(setC); }, []);
  if (!c) return <Text>Loading…</Text>;
  // UI Kit leaves untouched fields out of the form data, so keep the stored value for any field the user didn't edit.
  const onSubmit = async (data) => {
    const edited = Object.fromEntries(Object.entries(data || {}).filter(([, v]) => v !== undefined));
    setC(await invoke('saveContract', { ...c, ...edited }));
    setSaved(true);
  };
  return (
    <Stack space="space.200">
      <Heading size="medium">Scope Keeper: the agreed brief</Heading>
      <Text>Scope Keeper checks every client request against this brief. Paste the signed brief or statement of work exactly as agreed, because it quotes it word for word.</Text>
      <Form onSubmit={handleSubmit(onSubmit)}>
        <FormSection>
          <Label labelFor={getFieldId('briefText')}>Brief <RequiredAsterisk /></Label>
          <TextArea {...register('briefText', { required: true })} defaultValue={c.briefText} minimumRows={10} />
          <Label labelFor={getFieldId('roundsIncluded')}>Revision rounds included</Label>
          <Textfield {...register('roundsIncluded')} type="number" defaultValue={String(c.roundsIncluded)} />
          <Label labelFor={getFieldId('priceList')}>Price list for extras</Label>
          <TextArea {...register('priceList')} defaultValue={c.priceList} minimumRows={5} />
          <HelperMessage>One item per line, like "9:16 vertical cut: 30". Add "Extra revision round: 25" to price rounds over the limit.</HelperMessage>
          <Label labelFor={getFieldId('currency')}>Currency</Label>
          <Textfield {...register('currency')} defaultValue={c.currency} />
        </FormSection>
        <FormFooter><Button appearance="primary" type="submit">Save brief</Button></FormFooter>
      </Form>
      {saved && <SectionMessage appearance="success"><Text>Saved. Scope Keeper now uses this brief for every work item in this project.</Text></SectionMessage>}
    </Stack>
  );
};
ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
