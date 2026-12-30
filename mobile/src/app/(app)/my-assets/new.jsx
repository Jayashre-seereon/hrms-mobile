/**
 * Request an asset (web MyAssets → Request Asset): a type from Asset Master, what it is for and why. It goes through
 * the three approval steps, then the asset is issued from stock. Not during the notice period.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { getAssetFlow, getMyAssetTypes, requestAsset } from '@/api/assets';
import { Notice, StepTitle, todayIso } from '@/features/exit/exitKit';
import { RoutePanel } from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { FilterChips } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const options = (list) => list.map((v) => ({ label: v, value: v }));
const PURPOSES = options([
  'Regular work',
  'Replacement for faulty asset',
  'Project / client site',
  'Work from home',
  'Role-based access',
  'Travel',
  'Temporary / loaner',
]);
const DURATIONS = options(['Until separation', '1 month', '3 months', '6 months', '12 months']);
const URGENCIES = ['Low', 'Normal', 'High', 'Critical'].map((u) => ({ key: u, label: u }));

export default function RequestAssetScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const types = useQuery({ queryKey: ['assets', 'types'], queryFn: getMyAssetTypes, retry: false });
  const flow = useQuery({ queryKey: ['assets', 'flow'], queryFn: getAssetFlow, retry: false });
  const [typeId, setTypeId] = useState('');
  const [purpose, setPurpose] = useState('Regular work');
  const [duration, setDuration] = useState('Until separation');
  const [urgency, setUrgency] = useState('Normal');
  const [neededBy, setNeededBy] = useState('');
  const [specs, setSpecs] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const list = types.data?.asset_types ?? [];
  const pastDate = Boolean(neededBy) && neededBy < todayIso();
  const blocked = Boolean(types.data?.on_notice);

  const submit = useMutation({
    mutationFn: () =>
      requestAsset({
        asset_type_id: typeId,
        reason: reason.trim(),
        urgency,
        needed_by: neededBy || null,
        purpose,
        duration,
        specifications: specs.trim() || null,
      }),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['assets'] });
      Alert.alert('Asset request', `${saved.request_no} submitted. ${saved.status_message}.`);
      if (router.canGoBack()) router.back();
      else router.replace('/my-assets');
    },
    onError: (e) => setError(errorMessage(e, 'Could not submit the request.')),
  });

  return (
    <>
      <Header title="Request an asset" />
      <Page>
        {blocked ? <Notice toneName="gold">{types.data.notice_message}</Notice> : null}
        <DashPanel>
          <StepTitle n={1} title="What you need" />
          <Select
            label="Asset type *"
            value={typeId}
            onChange={setTypeId}
            options={list.map((t) => ({ value: t.id, label: [t.name, t.category].filter(Boolean).join(' · ') }))}
            placeholder={types.isLoading ? 'Loading types…' : 'Select a type'}
          />
          {types.error ? (
            <ErrorText>{errorMessage(types.error, 'Could not load the asset types.')}</ErrorText>
          ) : types.isSuccess && !list.length ? (
            <Notice toneName="slate">Your company has not set up any asset types yet.</Notice>
          ) : null}
          <Field
            label="Preferred specifications"
            value={specs}
            onChangeText={setSpecs}
            maxLength={300}
            placeholder="e.g. 16 GB RAM, 512 GB SSD, 14-inch"
          />
          <Select label="Purpose *" value={purpose} onChange={setPurpose} options={PURPOSES} />
        </DashPanel>

        <DashPanel>
          <StepTitle n={2} title="When and how long" />
          <View style={{ gap: 8 }}>
            <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>Urgency</Text>
            <FilterChips value={urgency} onChange={setUrgency} options={URGENCIES} />
          </View>
          <DateField
            label="Needed by"
            value={neededBy}
            onChange={setNeededBy}
            minimumDate={new Date(`${todayIso()}T00:00:00`)}
            clearable
            error={pastDate ? 'Choose today or a later date.' : ''}
          />
          <Select label="Duration needed" value={duration} onChange={setDuration} options={DURATIONS} />
        </DashPanel>

        <DashPanel>
          <StepTitle n={3} title="Reason" />
          <Field
            label="Why do you need it? *"
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={1000}
            placeholder="What you need it for and what happens without it"
          />
        </DashPanel>

        <RoutePanel flow={flow.data} last={{ title: 'Issued to you', note: 'The asset comes from stock and shows in My Assets' }} />

        <ErrorText>{error}</ErrorText>
        <Button
          title="Submit request"
          icon="paper-plane-outline"
          loading={submit.isPending}
          disabled={blocked || !typeId || !reason.trim() || pastDate}
          onPress={() => {
            setError('');
            submit.mutate();
          }}
        />
      </Page>
    </>
  );
}
