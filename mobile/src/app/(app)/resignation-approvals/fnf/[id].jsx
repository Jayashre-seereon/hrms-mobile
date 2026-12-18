/**
 * Full & Final settlement form (web FnfSettlements → FnfForm), made by the final approval of a resignation and worked by
 * the roles of the final step (what the person may do comes from `actions`):
 *  - the asset return checklist: Returned / Damaged / Lost with condition, remarks and the amount to recover
 *  - the earnings (automatic lines keep their name; the Leave encashment line stays hidden, as on the web), Save
 *    amounts and Recalculate while it is a draft; once settled the amounts can still be corrected (Edit amounts),
 *    and the employee gets the revised statement by mail
 *  - Settle with the payment reference, after the mail to the employee was shown and could be edited
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { getFnf, markFnfAsset, recalculateFnf, saveFnfLines, settleFnf } from '@/api/careerExit';
import {
  ASSET_TONE,
  AssetProgress,
  FNF_TONE,
  Fact,
  FactBand,
  MailFields,
  Notice,
  PersonRow,
  StatusPill,
  dayText,
  inr,
  todayIso,
} from '@/features/exit/exitKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { Pill } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading } from '@/ui/components';
import { DateField, Header, Page } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { tone } from '@/ui/tones';

const ASSET_STATES = ['Pending', 'Returned', 'Damaged', 'Lost'];
const AMOUNT = /^\d{0,9}(\.\d{0,2})?$/;

/** Server lines → editable rows. `saved`: it came from the server, so removing it has to be saved there. */
const toDraft = (rows) =>
  (rows ?? []).map((r) => ({ key: r.key ?? null, saved: true, label: r.label ?? '', amount: String(r.amount ?? ''), note: r.note ?? '' }));
const toBody = (rows) =>
  rows.map((r) => ({ key: r.key, label: r.label.trim(), amount: Number(r.amount || 0), note: r.note.trim() || null }));
const sum = (rows) => rows.reduce((n, r) => n + Number(r.amount || 0), 0);

export default function FnfFormScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams();
  const queryKey = ['career-exit', 'fnf-form', id];
  // Read when opened and on pull-to-refresh, not when the app comes back to the front: that would wipe amounts being
  // edited.
  const q = useQuery({
    queryKey,
    queryFn: () => getFnf(id),
    enabled: Boolean(id),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [form, setForm] = useState(null);
  const [earnings, setEarnings] = useState([]);
  const [deductions, setDeductions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(todayIso);
  const [remarks, setRemarks] = useState('');
  // A settled form is read-only until "Edit amounts"; Save amounts or Cancel ends the editing. A draft is always open.
  const [editing, setEditing] = useState(false);
  // The mail to the employee as a draft the approver may edit: { kind: "settle" | "revise", subject, body, undo? }.
  const [mail, setMail] = useState(null);

  const take = useCallback((next) => {
    setForm(next);
    setEarnings(toDraft(next.earnings));
    setDeductions(toDraft(next.deductions));
  }, []);
  useEffect(() => {
    if (q.data) take(q.data);
  }, [q.data, take]);

  const run = async (call, message) => {
    setSaving(true);
    try {
      const next = await call();
      take(next);
      qc.setQueryData(queryKey, next);
      qc.invalidateQueries({ queryKey: ['career-exit', 'fnf'] });
      qc.invalidateQueries({ queryKey: ['career-exit', 'summary'] });
      if (message) Alert.alert('Full & Final', message);
      return next;
    } catch (e) {
      Alert.alert('Full & Final', errorMessage(e, 'Could not save.'));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const dirty = useMemo(
    () =>
      !!form &&
      (JSON.stringify(toBody(earnings)) !== JSON.stringify(toBody(toDraft(form.earnings))) ||
        JSON.stringify(toBody(deductions)) !== JSON.stringify(toBody(toDraft(form.deductions)))),
    [form, earnings, deductions],
  );
  const lineProblem = [...earnings, ...deductions].some((r) => !r.label.trim());

  const open = form?.status === 'Draft';
  const canEdit = !!form?.actions?.can_edit;
  const canAmounts = !!form?.actions?.can_edit_amounts;
  const editSettled = !open && canAmounts && editing; // correcting the amounts of a settled form
  const changing = (open && canEdit) || editSettled; // the amounts can be changed now

  // the figures as the form shows them now, before saving
  const recovery = Number(form?.totals?.asset_recovery ?? 0);
  const net = sum(earnings) - sum(deductions) - recovery;

  // The statement mail, from the figures on the screen now (the server uses the same words by default).
  const draftMail = (kind, earned = earnings) => {
    const revised = kind === 'revise';
    const payable = sum(earned) - sum(deductions) - recovery;
    // a line with no amount (such as the hidden Leave encashment at 0) is left out of the mail
    const named = (rows) =>
      rows.filter((r) => r.label.trim() && Number(r.amount) > 0).map((r) => `${r.label.trim()}: ${inr(Number(r.amount))}`);
    const taken = [...named(deductions), ...(recovery > 0 ? [`Asset recovery: ${inr(recovery)}`] : [])];
    const parts = [
      revised
        ? `I have revised the amounts of your Full & Final Settlement ${form.no}. The updated statement is below.`
        : `Your Full & Final Settlement ${form.no} has been settled. The statement is below.`,
      `Last working day: ${dayText(form.last_working_day)}`,
      `Earnings\n${named(earned).join('\n') || 'None'}\nTotal earnings: ${inr(sum(earned))}`,
    ];
    if (taken.length) parts.push(`Deductions\n${taken.join('\n')}\nTotal deductions: ${inr(sum(deductions) + recovery)}`);
    parts.push(`${payable >= 0 ? 'Net payable to you' : 'Recoverable from you'}: ${inr(Math.abs(payable))}`);
    if (!revised && reference.trim())
      parts.push(`Payment reference: ${reference.trim()}${paidOn ? `\nPayment date: ${dayText(paidOn)}` : ''}`);
    return {
      kind,
      subject: `Full & Final Settlement ${form.no} - ${revised ? 'revised' : 'settled'}`,
      body: parts.join('\n\n'),
    };
  };

  // Back from the mail: a line that was being deleted comes back.
  const closeMail = () => {
    if (mail?.undo) setEarnings(mail.undo);
    setMail(null);
  };

  // Delete confirmed. A line not saved yet only leaves the screen. A saved one is removed on the server: at once on a
  // draft; on a settled form through the mail, as the employee is told ("Send and save" calls the API).
  const removeLine = async (row) => {
    const left = earnings.filter((r) => r !== row);
    if (!row.saved) {
      setEarnings(left);
      return;
    }
    if (!open) {
      setEarnings(left);
      setMail({ ...draftMail('revise', left), undo: earnings });
      return;
    }
    await run(() =>
      saveFnfLines(form.id, {
        earnings: toBody(left.filter((r) => r.label.trim())),
        deductions: toBody(deductions.filter((r) => r.label.trim())),
      }),
    );
  };
  const askRemove = (row) =>
    Alert.alert(
      'Delete this line?',
      `${row.label.trim() || 'Unnamed line'}${Number(row.amount) > 0 ? ` — ${inr(Number(row.amount))}` : ''} will be removed from the settlement.${
        row.saved && !open ? ' You will see the mail to the employee before it is saved.' : ''
      }`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeLine(row) },
      ],
    );

  const sendMail = async () => {
    const note = { email_subject: mail.subject.trim(), email_message: mail.body.trim() };
    const saved =
      mail.kind === 'settle'
        ? await run(
            () =>
              settleFnf(form.id, {
                payment_reference: reference.trim(),
                payment_date: paidOn || null,
                remarks: remarks.trim() || null,
                ...note,
              }),
            `${form.no} settled and the employee mailed.`,
          )
        : await run(
            () =>
              saveFnfLines(form.id, {
                earnings: toBody(earnings.filter((r) => r.label.trim())),
                deductions: toBody(deductions.filter((r) => r.label.trim())),
                ...note,
              }),
            'Amounts saved and the employee mailed.',
          );
    if (saved) {
      setMail(null);
      setEditing(false);
    }
  };

  const saveAmounts = async () => {
    if (editSettled) {
      setMail(draftMail('revise')); // the employee is told: show the mail first
      return;
    }
    const saved = await run(() => saveFnfLines(form.id, { earnings: toBody(earnings), deductions: toBody(deductions) }));
    if (saved) setEditing(false);
  };

  // The Leave encashment line is hidden for now; it stays in the data and is saved as it is.
  const shown = earnings.filter((r) => r.key !== 'leave');
  const setShown = (next) => setEarnings([...next, ...earnings.filter((r) => r.key === 'leave')]);
  const pendingAssets = (form?.assets ?? []).filter((a) => a.status === 'Pending').length;
  const [red] = tone(c, 'red');

  return (
    <>
      <Header title={form?.no ? `Full & Final ${form.no}` : 'Full & Final'} />
      <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
        {q.isLoading ? (
          <Loading />
        ) : q.error ? (
          <ErrorText>{errorMessage(q.error, 'Could not load the settlement.')}</ErrorText>
        ) : form ? (
          <>
            <DashPanel>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>Full & Final settlement</Text>
                  <Text style={{ color: c.muted, fontSize: 12.5 }}>
                    {form.no} · resignation {form.request_no}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <StatusPill status={form.status} tones={FNF_TONE} />
                  {editSettled ? <Pill toneName="gold">Editing</Pill> : null}
                </View>
              </View>
              <Text style={{ color: c.muted, fontSize: 12.5, marginTop: -4 }}>
                Generated {dayText(form.generated_on)} after the final approval
                {form.generated_by?.role ? ` by ${form.generated_by.role}` : ''}.
              </Text>
              <PersonRow
                name={form.employee?.code ? `${form.employee.name} (${form.employee.code})` : form.employee?.name}
                sub={[form.employee?.designation, form.employee?.department].filter(Boolean).join(' · ')}
              />
              <FactBand>
                <Fact label="Reason" value={form.resignation?.reason} wide />
                <Fact label="Date of joining" value={dayText(form.employee?.joined_on)} />
                <Fact label="Notice period" value={form.resignation?.notice_period_days != null ? `${form.resignation.notice_period_days} days` : ''} />
                <Fact label="Requested last day" value={dayText(form.resignation?.requested_last_working_day)} />
                <Fact label="Final last working day" value={dayText(form.last_working_day)} />
              </FactBand>
            </DashPanel>

            <DashPanel title="Asset return checklist" subtitle="What the employee still holds">
              <AssetProgress total={(form.assets ?? []).length} pending={pendingAssets} />
              {(form.assets ?? []).length ? (
                <View style={{ gap: 10 }}>
                  {form.assets.map((asset) => (
                    <AssetRow
                      key={`${asset.id}-${asset.status}-${asset.checked_at}`}
                      asset={asset}
                      editable={open && canEdit}
                      onSave={(itemId, body) => run(() => markFnfAsset(form.id, itemId, body))}
                    />
                  ))}
                </View>
              ) : (
                <Notice toneName="green" icon="checkmark-circle-outline">
                  No company assets are assigned to this employee, so there is nothing to return.
                </Notice>
              )}
            </DashPanel>

            <DashPanel
              title="Earnings"
              subtitle={changing ? 'Automatic lines keep their name' : undefined}
              action={!open && canAmounts && !editing ? 'Edit amounts' : undefined}
              onAction={() => setEditing(true)}>
              {changing ? (
                <View style={{ gap: 10 }}>
                  {shown.map((row, i) => (
                    <LineEditor
                      key={i}
                      row={row}
                      onChange={(patch) => setShown(shown.map((r, n) => (n === i ? { ...r, ...patch } : r)))}
                      onRemove={() => askRemove(row)}
                    />
                  ))}
                  {!shown.length ? <Text style={{ color: c.muted, fontSize: 13 }}>Nothing added.</Text> : null}
                  {shown.length < 30 ? (
                    <Button
                      title="Add line"
                      variant="outline"
                      size="sm"
                      icon="add"
                      onPress={() => setShown([...shown, { key: null, label: '', amount: '', note: '' }])}
                    />
                  ) : null}
                  {lineProblem ? <ErrorText>Every line needs a name.</ErrorText> : null}
                  <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                    <View style={{ flexGrow: 1 }}>
                      <Button
                        title="Save amounts"
                        size="sm"
                        icon="save-outline"
                        loading={saving}
                        disabled={!dirty || lineProblem || saving}
                        onPress={saveAmounts}
                      />
                    </View>
                    {open ? (
                      <View style={{ flexGrow: 1 }}>
                        <Button
                          title="Recalculate"
                          variant="outline"
                          size="sm"
                          icon="refresh"
                          disabled={saving}
                          onPress={() => run(() => recalculateFnf(form.id), 'Recalculated: the automatic lines were worked out again.')}
                        />
                      </View>
                    ) : null}
                    {editSettled ? (
                      <View style={{ flexGrow: 1 }}>
                        <Button
                          title="Cancel"
                          variant="outline"
                          size="sm"
                          disabled={saving}
                          onPress={() => {
                            take(form); // drop the unsaved changes
                            setEditing(false);
                          }}
                        />
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : (
                <Statement rows={shown} />
              )}
            </DashPanel>

            <DashPanel>
              <View style={styles.totals}>
                <Total label="Earnings" value={inr(sum(earnings))} />
                <Total label="Deductions" value={inr(sum(deductions))} />
                <Total label="Asset recovery" value={inr(recovery)} />
              </View>
              <View style={[styles.net, { backgroundColor: c.mutedBg }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: net >= 0 ? c.muted : red, fontSize: 12, fontWeight: '600' }}>
                    {net >= 0 ? 'Net payable to employee' : 'Recoverable from employee'}
                  </Text>
                  {dirty ? <Text style={{ color: c.muted, fontSize: 11 }}>Not saved yet</Text> : null}
                </View>
                <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{inr(Math.abs(net))}</Text>
              </View>
            </DashPanel>

            {open && form.actions?.can_settle ? (
              <DashPanel title="Settle" subtitle="Pay the employee, then close the settlement">
                <Field label="Payment reference *" value={reference} onChangeText={setReference} maxLength={100} placeholder="UTR / cheque no." />
                <DateField label="Payment date" value={paidOn} onChange={setPaidOn} />
                <Field label="Remarks" value={remarks} onChangeText={setRemarks} multiline maxLength={500} placeholder="Optional" />
                {form.actions.settle_blocked || dirty || editing ? (
                  <Notice toneName="gold" icon="information-circle-outline">
                    {[form.actions.settle_blocked ? `${form.actions.settle_blocked}.` : '', dirty ? 'Save the amounts first.' : editing ? 'Save or cancel your editing first.' : '']
                      .filter(Boolean)
                      .join(' ')}
                  </Notice>
                ) : null}
                <Button
                  title="Settle Full & Final"
                  icon="checkmark-done-outline"
                  disabled={saving || dirty || editing || !reference.trim() || !!form.actions.settle_blocked}
                  onPress={() => setMail(draftMail('settle'))}
                />
              </DashPanel>
            ) : null}

            {form.settled ? (
              <DashPanel>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="checkmark-circle" size={18} color={tone(c, 'green')[0]} />
                  <Text style={{ flex: 1, color: c.text, fontWeight: '700', fontSize: 14 }}>
                    Settled on {dayText(form.settled.at)}
                    {form.settled.by ? ` by ${form.settled.by}` : ''}
                  </Text>
                </View>
                <Text style={{ color: c.muted, fontSize: 12.5 }}>
                  Payment {form.settled.payment_reference}
                  {form.settled.payment_date ? ` · paid ${dayText(form.settled.payment_date)}` : ''}
                  {form.settled.remarks ? ` · “${form.settled.remarks}”` : ''}
                </Text>
              </DashPanel>
            ) : null}

            {(form.history ?? []).length ? (
              <DashPanel title="History">
                <View style={{ gap: 6 }}>
                  {[...form.history].reverse().map((h, i) => (
                    <Text key={i} style={{ color: c.muted, fontSize: 12.5 }}>
                      {dayText(h.at)} · <Text style={{ color: c.text, textTransform: 'capitalize' }}>{h.action}</Text>
                      {h.by_name ? ` by ${h.by_name}` : ''}
                      {h.detail ? ` — ${h.detail}` : ''}
                    </Text>
                  ))}
                </View>
              </DashPanel>
            ) : null}
          </>
        ) : null}
      </Page>

      <Sheet
        visible={!!mail}
        title={mail?.kind === 'settle' ? 'Mail the settlement' : 'Mail the revised settlement'}
        hint={`This mail goes to ${form?.employee?.name ?? 'the employee'}. You can edit it before it is sent.`}
        action={saving ? 'Saving…' : mail?.kind === 'settle' ? 'Send and settle' : 'Send and save'}
        disabled={saving || !mail?.subject.trim() || !mail?.body.trim()}
        onAction={sendMail}
        onClose={() => (saving ? null : closeMail())}>
        {mail ? <MailFields mail={mail} onChange={(next) => setMail({ ...mail, ...next })} to={form?.employee?.name} /> : null}
      </Sheet>
    </>
  );
}

function Total({ label, value }) {
  const c = useColors();
  return (
    <View style={{ flexBasis: '30%', flexGrow: 1, gap: 2 }}>
      <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '700' }}>{value}</Text>
    </View>
  );
}

/** The earnings as a statement: name (and note) on the left, the amount on the right. */
function Statement({ rows }) {
  const c = useColors();
  if (!rows.length) return <Text style={{ color: c.muted, fontSize: 13 }}>Nothing added.</Text>;
  return (
    <View style={[styles.list, { borderColor: c.border }]}>
      {rows.map((r, i) => (
        <View key={i} style={[styles.listRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '600' }}>{r.label || 'Unnamed line'}</Text>
            {r.note ? <Text style={{ color: c.muted, fontSize: 12 }}>{r.note}</Text> : null}
          </View>
          <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '700' }}>{inr(Number(r.amount || 0))}</Text>
        </View>
      ))}
    </View>
  );
}

/** One earnings line being edited: name (fixed for an automatic line), amount and note; a new line can be removed. */
function LineEditor({ row, onChange, onRemove }) {
  const c = useColors();
  const input = (extra) => [styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }, extra];
  return (
    <View style={[styles.line, { borderColor: c.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          value={row.label}
          editable={!row.key}
          maxLength={100}
          placeholder="Name"
          placeholderTextColor={c.muted}
          accessibilityLabel="Earnings name"
          onChangeText={(label) => onChange({ label })}
          style={input({ flex: 1, minWidth: 0, backgroundColor: row.key ? c.mutedBg : c.card })}
        />
        {!row.key ? (
          <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove line" style={styles.trash}>
            <Ionicons name="trash-outline" size={18} color={c.muted} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={row.amount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          placeholderTextColor={c.muted}
          accessibilityLabel="Earnings amount"
          onChangeText={(amount) => AMOUNT.test(amount) && onChange({ amount })}
          style={input({ width: 120, flexShrink: 0 })}
        />
        <TextInput
          value={row.note}
          maxLength={200}
          placeholder="Note"
          placeholderTextColor={c.muted}
          accessibilityLabel="Earnings note"
          onChangeText={(note) => onChange({ note })}
          style={input({ flex: 1, minWidth: 0 })}
        />
      </View>
    </View>
  );
}

/** One asset of the return checklist (web AssetRow). */
function AssetRow({ asset, editable, onSave }) {
  const c = useColors();
  const [state, setState] = useState(asset.status);
  const [remarks, setRemarks] = useState(asset.remarks ?? '');
  const [condition, setCondition] = useState(asset.condition_on_return ?? '');
  const [recovery, setRecovery] = useState(String(asset.recovery_amount ?? 0));
  const [saving, setSaving] = useState(false);
  const charge = state === 'Damaged' || state === 'Lost';
  const changed =
    state !== asset.status ||
    (state !== 'Pending' &&
      (remarks !== (asset.remarks ?? '') ||
        condition !== (asset.condition_on_return ?? '') ||
        (charge && Number(recovery || 0) !== Number(asset.recovery_amount ?? 0))));
  const valid = state === 'Pending' ? state !== asset.status : !charge || remarks.trim().length > 0;
  // a returned or damaged asset is back with the company: it can only move between those two
  const locked = asset.status === 'Returned' || asset.status === 'Damaged';

  const save = async () => {
    setSaving(true);
    try {
      await onSave(asset.id, {
        status: state,
        condition_on_return: state === 'Pending' ? null : condition.trim() || null,
        recovery_amount: charge ? Number(recovery || 0) : 0,
        remarks: state === 'Pending' ? null : remarks.trim() || null,
      });
    } finally {
      setSaving(false);
    }
  };

  const meta = [
    asset.asset_type,
    asset.serial_number && `S/N ${asset.serial_number}`,
    asset.assigned_on && `issued ${dayText(asset.assigned_on)}`,
    asset.condition_at_issue && `${asset.condition_at_issue} when issued`,
  ]
    .filter(Boolean)
    .join(' · ');
  const checked = [
    asset.condition_on_return,
    asset.remarks,
    asset.recovery_amount > 0 && `Recovery ${inr(asset.recovery_amount)}`,
    asset.checked_by && `by ${asset.checked_by}`,
    asset.checked_at && dayText(asset.checked_at),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={[styles.asset, { borderColor: c.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '700' }}>
            {asset.name || asset.asset_type}
            {asset.tag ? <Text style={{ color: c.muted, fontSize: 12, fontWeight: '500' }}>  {asset.tag}</Text> : null}
          </Text>
          {meta ? <Text style={{ color: c.muted, fontSize: 12 }}>{meta}</Text> : null}
        </View>
        <StatusPill status={asset.status} tones={ASSET_TONE} />
      </View>

      {editable ? (
        <>
          <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup">
            {ASSET_STATES.map((name) => {
              const on = state === name;
              const disabled = locked && !['Returned', 'Damaged'].includes(name);
              return (
                <Pressable
                  key={name}
                  onPress={() => setState(name)}
                  disabled={disabled}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, disabled }}
                  style={[
                    styles.choice,
                    on ? { backgroundColor: c.primary, borderColor: c.primary } : { backgroundColor: c.background, borderColor: c.border },
                    disabled && { opacity: 0.4 },
                  ]}>
                  <Text numberOfLines={1} style={{ color: on ? c.primaryText : c.text, fontSize: 12.5, fontWeight: '600' }}>
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {state !== 'Pending' ? (
            <>
              <Field
                label="Condition on return"
                value={condition}
                onChangeText={setCondition}
                maxLength={100}
                editable={state !== 'Lost'}
                placeholder={state === 'Lost' ? 'Not returned' : 'e.g. Good, scratched screen'}
              />
              <Field
                label={charge ? 'What happened to it? *' : 'Remarks'}
                value={remarks}
                onChangeText={setRemarks}
                maxLength={300}
                placeholder={charge ? 'Required' : 'Optional'}
              />
              {charge ? (
                <Field
                  label="Amount to recover (₹)"
                  value={recovery}
                  keyboardType="decimal-pad"
                  onChangeText={(v) => AMOUNT.test(v) && setRecovery(v)}
                />
              ) : null}
            </>
          ) : null}
          {changed ? (
            <Button title="Save" size="sm" icon="checkmark" loading={saving} disabled={!valid || saving} onPress={save} />
          ) : null}
        </>
      ) : asset.status !== 'Pending' && checked ? (
        <Text style={{ color: c.muted, fontSize: 12 }}>{checked}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  net: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 12 },
  list: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  line: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 },
  input: { height: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 14.5 },
  trash: { width: 36, height: 42, alignItems: 'center', justifyContent: 'center' },
  asset: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  choice: { flex: 1, minWidth: 0, alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 4, paddingVertical: 7 },
});
