/** Pieces of the My Assets screens: the asset and request cards, and the sheet behind every action on them. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  acceptAssetReturn,
  approveAssetRequest,
  askAssetReturn,
  cancelAssetRequest,
  openHandover,
  rejectAssetRequest,
  rejectAssetReturn,
  returnMyAsset,
} from '@/api/assets';
import { Fact, FactBand, Notice, StatusPill, StepTrack, dayText } from '@/features/exit/exitKit';
import { REQUEST_TONE, statusLabel, useFileAction } from '@/features/requests/requestKit';
import { FilterChips, Pill } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field } from '@/ui/components';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';

/** An employee's own request names a type only; an assignment names one asset by its tag. */
export const isAsk = (row) => row.kind === 'request';
export const assetTitle = (row) => (isAsk(row) ? row.asset_type : row.asset_name || row.asset_type);

const ICONS = [
  [/laptop|notebook|macbook/i, 'laptop-outline'],
  [/phone|mobile|sim/i, 'phone-portrait-outline'],
  [/tablet|ipad/i, 'tablet-portrait-outline'],
  [/desktop|monitor|screen|display/i, 'desktop-outline'],
  [/licen[cs]e|software|subscription/i, 'key-outline'],
  [/vehicle|car|bike/i, 'car-outline'],
  [/head(set|phone)/i, 'headset-outline'],
  [/print/i, 'print-outline'],
  [/card|badge/i, 'card-outline'],
];
const iconOf = (text) => ICONS.find(([re]) => re.test(text ?? ''))?.[1] ?? 'cube-outline';

function AssetHead({ title, sub, icon, right }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
        <Ionicons name={icon} size={21} color={c.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text numberOfLines={2} style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>
          {title}
        </Text>
        <Text numberOfLines={2} style={{ color: c.muted, fontSize: 12 }}>
          {sub}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function HandoverButton({ id, tag }) {
  const [busy, open] = useFileAction('Handover form', () => openHandover(id, tag));
  return <Button title="Handover" size="sm" variant="outline" icon="document-text-outline" loading={busy} onPress={open} />;
}

const HELD = {
  requested: { label: 'Return sent', tone: 'gold' },
  asked: { label: 'Return asked', tone: 'orange' },
  rejected: { label: 'Return rejected', tone: 'red' },
};

/** An asset the employee holds, with where its return stands. */
export function HeldAssetCard({ asset, onReturn }) {
  const c = useColors();
  const [more, setMore] = useState(false);
  const state = HELD[asset.return_status] ?? { label: 'With you', tone: 'green' };
  const extra = [
    ['Specifications', asset.specifications],
    ['Accessories', (asset.accessories ?? []).join(', ')],
    ['Purpose', asset.purpose],
    ['Location of use', asset.location],
    ['Renewal due', dayText(asset.renewal_date)],
    ['Remarks', asset.notes],
    ['Request', asset.request_no],
  ].filter(([, value]) => value);
  return (
    <View style={[styles.card, { borderColor: c.border, backgroundColor: c.background }]}>
      <AssetHead
        title={asset.name || asset.asset_type}
        sub={[asset.tag, asset.model].filter(Boolean).join(' · ')}
        icon={iconOf(`${asset.asset_type} ${asset.name}`)}
        right={
          <Pill toneName={state.tone} dot>
            {state.label}
          </Pill>
        }
      />
      {asset.return_status === 'asked' ? (
        <Notice toneName="orange" icon="arrow-undo-outline">
          {`You are asked to return this asset${asset.return_note ? `: ${asset.return_note}` : '.'}`}
        </Notice>
      ) : asset.return_status === 'requested' ? (
        <Notice toneName="gold" icon="time-outline">
          {`Returned on ${dayText(asset.return_at)}. It stays in your name until the return is checked.`}
        </Notice>
      ) : asset.return_status === 'rejected' ? (
        <Notice toneName="red" icon="close-circle-outline">
          {`Return rejected on ${dayText(asset.return_at)}${asset.return_note ? `: ${asset.return_note}` : '.'}`}
        </Notice>
      ) : null}
      <FactBand>
        <Fact label="Type" value={asset.asset_type} />
        <Fact label="Condition" value={asset.condition} />
        <Fact label="Issued on" value={dayText(asset.assigned_on)} />
        <Fact label="Return by" value={dayText(asset.expected_return_date) || 'Until separation'} />
        <Fact label="Serial / license" value={asset.license_key || asset.serial_number} wide />
        {more ? extra.map(([label, value]) => <Fact key={label} label={label} value={value} wide />) : null}
      </FactBand>
      {extra.length ? (
        <Pressable
          onPress={() => setMore(!more)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ expanded: more }}
          style={styles.more}>
          <Text style={{ color: c.primary, fontSize: 12.5, fontWeight: '700' }}>{more ? 'Less' : 'More details'}</Text>
          <Ionicons name={more ? 'chevron-up' : 'chevron-down'} size={14} color={c.primary} />
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <HandoverButton id={asset.id} tag={asset.tag} />
        </View>
        {asset.return_status !== 'requested' ? (
          <View style={{ flex: 1 }}>
            <Button
              title="Return asset"
              size="sm"
              variant={asset.return_status === 'asked' ? 'primary' : 'outline'}
              icon="arrow-undo-outline"
              onPress={onReturn}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** One request: what, how urgent, the three steps and where it stands. `person`: also whose it is (approvals). */
export function AssetRequestCard({ row, person, onOpen, onAction }) {
  const c = useColors();
  const returning = isAsk(row) ? null : row.returned_on ? null : row.return_status;
  return (
    <View style={[styles.card, { borderColor: c.border, backgroundColor: c.background }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`View ${row.request_no}`}
        style={({ pressed }) => ({ gap: 10, opacity: pressed ? 0.8 : 1 })}>
        <AssetHead
          title={assetTitle(row)}
          sub={
            isAsk(row)
              ? [`${row.urgency ?? 'Normal'} urgency`, row.needed_by && `needed by ${dayText(row.needed_by)}`]
                  .filter(Boolean)
                  .join(' · ')
              : [row.asset_tag, row.asset_type].filter(Boolean).join(' · ')
          }
          icon={iconOf(`${row.asset_type} ${row.asset_name ?? ''}`)}
          right={
            <StatusPill
              status={row.returned_on ? 'Cancelled' : row.status}
              label={row.returned_on ? 'Returned' : statusLabel(row)}
              tones={REQUEST_TONE}
            />
          }
        />
        {person ? (
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 13.5, fontWeight: '700' }}>
            {row.employee?.name}
            <Text style={{ color: c.muted, fontWeight: '500' }}> · {row.employee?.code}</Text>
          </Text>
        ) : null}
        {isAsk(row) && row.notes ? (
          <Text numberOfLines={2} style={{ color: c.text, fontSize: 13.5, lineHeight: 19 }}>
            {row.notes}
          </Text>
        ) : null}
        <View style={styles.line}>
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {row.request_no} · {dayText(row.created_at)}
          </Text>
          <StepTrack steps={row.steps} />
        </View>
        <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '600' }}>{row.status_message}</Text>
        {returning === 'requested' || returning === 'asked' ? (
          <Pill toneName="gold">{returning === 'requested' ? 'Returned, to be checked' : 'Waiting for the employee to return it'}</Pill>
        ) : null}
      </Pressable>
      {onAction ? <AssetButtons row={row} onAction={onAction} /> : null}
    </View>
  );
}

/** What the server lets the signed-in person do as an approver. `onAction(action)` opens the sheet. */
export function AssetButtons({ row, onAction }) {
  const a = row.actions ?? {};
  const waiting = row.return_status === 'requested';
  const list = [
    a.can_reject && ['reject', 'Reject', 'outline', 'close'],
    a.can_approve && ['approve', 'Approve', 'primary', 'checkmark'],
    a.can_return && waiting && ['rejectReturn', 'Reject return', 'outline', 'close'],
    a.can_return && waiting && ['acceptReturn', 'Verify return', 'primary', 'checkmark'],
    a.can_return && !waiting && row.return_status !== 'asked' && ['askReturn', 'Ask to return', 'outline', 'arrow-undo-outline'],
  ].filter(Boolean);
  if (!list.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {list.map(([action, title, variant, icon]) => (
        <View key={action} style={{ flex: 1 }}>
          <Button title={title} size="sm" variant={variant} icon={icon} onPress={() => onAction(action)} />
        </View>
      ))}
    </View>
  );
}

/** `run(row, remarks, condition)`; `optional`: remarks may be left empty. */
const ACTIONS = {
  approve: {
    title: 'Approve',
    placeholder: 'Remarks for approving',
    run: (row, remarks) => approveAssetRequest(row.id, { step: row.current_step, remarks }),
  },
  reject: {
    title: 'Reject',
    placeholder: 'Reason for rejecting',
    danger: true,
    run: (row, remarks) => rejectAssetRequest(row.id, { step: row.current_step, remarks }),
  },
  withdraw: {
    title: 'Withdraw',
    placeholder: 'Why are you withdrawing this request?',
    danger: true,
    run: (row, remarks) => cancelAssetRequest(row.id, { remarks }),
  },
  cancel: {
    title: 'Cancel',
    button: 'Cancel request',
    optional: true,
    danger: true,
    run: (row, remarks) => cancelAssetRequest(row.id, { remarks }),
  },
  askReturn: {
    title: 'Ask to return',
    placeholder: 'e.g. project over, replacement issued',
    run: (row, remarks) => askAssetReturn(row.id, { remarks }),
    done: 'the employee is asked to return it',
  },
  acceptReturn: {
    title: 'Verify return',
    button: 'Accept return',
    optional: true,
    condition: true,
    run: (row, remarks, condition) => acceptAssetReturn(row.id, { remarks, condition }),
    done: 'return accepted',
  },
  rejectReturn: {
    title: 'Reject return',
    placeholder: 'e.g. asset not received, charger missing',
    danger: true,
    run: (row, remarks) => rejectAssetReturn(row.id, { remarks }),
    done: 'return rejected',
  },
  // the holder, from My Assets
  giveBack: {
    title: 'Return',
    button: 'Return asset',
    placeholder: 'e.g. received a replacement',
    run: (row, remarks) => returnMyAsset(row.id, { remarks }),
    done: 'marked as returned. Hand the asset over so the return can be checked',
  },
};

/**
 * `acting`: { row, action } or null. `onDone(saved)`: the request as saved, or nothing when someone else acted first
 * (404 / 409), so the lists must be read again.
 */
export function AssetActionSheet({ acting, onClose, onDone }) {
  return acting ? <ActionForm key={`${acting.row.id}-${acting.action}`} {...acting} onClose={onClose} onDone={onDone} /> : null;
}

function ActionForm({ row, action, onClose, onDone }) {
  const c = useColors();
  const config = ACTIONS[action];
  const [remarks, setRemarks] = useState('');
  const [condition, setCondition] = useState('Good');
  const [error, setError] = useState('');
  const givingBack = action === 'giveBack';
  // Asked to return it: the server needs no reason.
  const optional = config.optional || (givingBack && row.return_status === 'asked');

  const save = useMutation({
    mutationFn: () => config.run(row, remarks.trim() || null, condition),
    onSuccess: (saved) => {
      Alert.alert('Assets', `${saved.request_no}: ${config.done ?? saved.status_message}.`);
      onDone(saved);
    },
    onError: (e) => {
      const message = errorMessage(e, 'Could not save.');
      if ([404, 409].includes(e?.response?.status)) {
        Alert.alert('Assets', message);
        onDone();
      } else setError(message);
    },
  });

  const accessories = (row.accessories ?? []).join(', ');
  return (
    <Sheet
      visible
      title={`${config.title} ${givingBack ? row.name || row.asset_type : row.request_no}`}
      hint={
        givingBack
          ? `Hand over ${row.tag}${accessories ? ` with its accessories (${accessories})` : ''}. It stays in your name until the return is checked.`
          : [
              isAsk(row) ? `${row.asset_type} requested` : `${row.asset_tag} · ${row.asset_name}`,
              action === 'withdraw' ? '' : row.employee?.name,
              action === 'approve' || action === 'reject' ? row.current_step_label : '',
            ]
              .filter(Boolean)
              .join(' · ')
      }
      action={save.isPending ? 'Saving…' : (config.button ?? config.title)}
      actionVariant={config.danger ? 'danger' : 'primary'}
      disabled={save.isPending || (!optional && !remarks.trim())}
      onAction={() => {
        setError('');
        save.mutate();
      }}
      closeLabel="Close"
      onClose={() => (save.isPending ? null : onClose())}>
      {(row.return_status === 'requested' || (givingBack && row.return_status === 'asked')) && row.return_note ? (
        <Notice toneName="slate" icon="chatbubble-ellipses-outline">
          {`${givingBack ? 'Asked to return' : "Employee's reason"}: ${row.return_note}`}
        </Notice>
      ) : null}
      {config.condition ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>Condition of the asset *</Text>
          <FilterChips
            value={condition}
            onChange={setCondition}
            options={[
              { key: 'Good', label: 'Good' },
              { key: 'Damaged', label: 'Damaged' },
            ]}
          />
          <Text style={{ color: c.muted, fontSize: 12 }}>
            {condition === 'Damaged' ? 'It cannot be assigned again until it is marked repaired.' : 'It goes back to stock.'}
          </Text>
        </View>
      ) : null}
      <Field
        label={`${givingBack ? 'Reason for returning' : 'Remarks'}${optional ? '' : ' *'}`}
        value={remarks}
        onChangeText={setRemarks}
        multiline
        maxLength={500}
        placeholder={config.placeholder ?? 'Optional'}
      />
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  icon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
});
