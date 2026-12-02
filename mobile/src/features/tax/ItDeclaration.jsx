import { useState } from 'react';
import { Alert, View } from 'react-native';
import { pickFiles } from '@/features/finance/files';
import { Buttons, Line, NumberField, opt, Panel, Strong, Wrap } from '@/features/finance/parts';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { Badge, ItemCard, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  addDeclarationProof,
  DECLARATION_PROOFS,
  useDeclarations,
} from '@/web/features/payroll/data/declaration-data';
import {
  DECLARATION_COMPONENTS,
  declarationTotal,
  getDeclaration,
  money,
  REPORT_FYS,
  saveDeclaration,
  withAddedField,
  withRemovedField,
} from '@/web/features/payroll/data/payroll-reports';
import { NEW_REGIME_RULES } from '@/web/features/payroll/data/statutory-data';
import { exportMatrixPdf } from '@/web/lib/export-utils';
import { FySelect } from './YtdReport';

const statusTone = (s) => (s === 'Locked' ? 'danger' : s === 'Submitted' ? 'primary' : 'warning');
const proofTone = (s) => (s === 'Verified' ? 'primary' : s === 'Rejected' ? 'danger' : 'warning');

/** Form 12BB declaration — editable when not locked (web ItReports.ItDeclaration). */
export function ItDeclaration({ emp, readOnly = false }) {
  const c = useColors();
  useDeclarations();
  const [fy, setFy] = useState(REPORT_FYS[0]);
  const stored = getDeclaration(emp.id, fy);
  const [draft, setDraft] = useState(stored);

  // Re-sync when employee or FY changes.
  const key = `${emp.id}|${fy}`;
  const [lastKey, setLastKey] = useState(key);
  if (lastKey !== key) {
    setLastKey(key);
    setDraft(getDeclaration(emp.id, fy));
  }

  const locked = readOnly || draft.status === 'Locked';
  const total = declarationTotal(draft.sections);
  const declaredRows = draft.sections.flatMap((s) =>
    s.fields
      .filter((f) => (Number(f.amount) || 0) > 0)
      .map((f) => ({ section: s.title, key: f.key, label: f.label, amount: Number(f.amount) || 0 })),
  );

  const sectionTitles = draft.sections.map((s) => s.title);
  const [addSection, setAddSection] = useState(sectionTitles[3] ?? sectionTitles[0]);
  const [addComponent, setAddComponent] = useState('__custom');
  const [customLabel, setCustomLabel] = useState('');
  const [basis, setBasis] = useState('Annual');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [proofSection, setProofSection] = useState(sectionTitles[0]);

  const catalogue = DECLARATION_COMPONENTS.filter((x) => x.section === addSection);
  const say = (message) => Alert.alert('IT Declaration', message);

  const addField = () => {
    const label = addComponent === '__custom' ? customLabel.trim() : addComponent;
    const value = Number(amount) || 0;
    if (!label) return say('Give the component a name');
    if (value <= 0) return say('Enter an amount greater than zero');
    const annual = basis === 'Monthly' ? value * 12 : value;
    setDraft((d) => withAddedField(d, addSection, label, annual, note.trim() || undefined));
    setCustomLabel('');
    setAmount('');
    setNote('');
    say(`${label} added — ₹ ${money(annual)} declared for ${fy}`);
  };

  const setFieldAmount = (sectionIdx, fieldIdx, value) =>
    setDraft((d) => ({
      ...d,
      sections: d.sections.map((s, i) =>
        i !== sectionIdx
          ? s
          : {
              ...s,
              fields: s.fields.map((f, j) =>
                j === fieldIdx ? { ...f, amount: Math.max(0, Number(value) || 0) } : f,
              ),
            },
      ),
    }));

  const persist = (status) => {
    const amt = (k) => Number(draft.sections.flatMap((s) => s.fields).find((f) => f.key === k)?.amount) || 0;
    if (status === 'Submitted' && amt('prev.tds') > amt('prev.salary'))
      return say('TDS by the previous employer cannot exceed the salary declared from that employer.');
    const saved = saveDeclaration(draft, status);
    if (!saved) {
      setDraft(getDeclaration(emp.id, fy));
      return say(`Payroll has locked your ${fy} declaration — your changes were not saved.`);
    }
    setDraft(saved);
    say(status === 'Submitted' ? `Declaration submitted for ${fy}` : `Draft saved for ${fy}`);
  };

  const uploadProof = async () => {
    const [name] = await pickFiles();
    if (!name) return;
    addDeclarationProof(emp.id, fy, { section: proofSection, name });
    const fresh = getDeclaration(emp.id, fy);
    // Keep unsaved amount edits — only pull the new proof list + history.
    setDraft((d) => ({ ...d, proofs: fresh.proofs, history: fresh.history }));
    say(`${name} uploaded under ${proofSection}`);
  };

  const download12bb = () =>
    exportMatrixPdf({
      title: 'Form 12BB — Details of claims and evidence thereof',
      subtitle: `${fy} · ${draft.regime} · ${draft.status}`,
      details: [
        { label: 'Name of the employee', value: `${emp.name} (${emp.id})` },
        { label: 'Designation', value: emp.role },
        { label: 'Financial Year', value: fy },
        { label: 'Tax regime', value: draft.regime },
        { label: 'Total declared', value: `₹ ${money(total)}` },
      ],
      columns: ['Amount (₹)'],
      groups: draft.sections.map((s) => ({
        name: s.title,
        rows: [
          ...s.fields.map((f) => ({ label: f.label, values: [money(f.amount)] })),
          {
            label: 'Sub total',
            strong: true,
            values: [money(s.fields.reduce((t, f) => t + (Number(f.amount) || 0), 0))],
          },
        ],
      })),
      note: 'Declared by the employee under Rule 26C of the Income-tax Rules, 1962. Supporting evidence to be produced on demand.',
    });

  return (
    <>
      <FySelect value={fy} onChange={setFy} />
      <Wrap>
        <Badge label="New Tax Regime (s.115BAC)" tone="primary" />
        <Badge label={draft.status.toUpperCase()} tone={statusTone(draft.status)} />
        <Muted style={{ fontSize: 12 }}>Last updated {draft.updatedOn}</Muted>
      </Wrap>
      <Button title="Download Form 12BB" variant="outline" onPress={download12bb} />

      <Card style={{ gap: 0 }}>
        <Row label="Employee" value={`${emp.name} (${emp.id})`} />
        <Row label="Total declared" value={`₹ ${money(total)}`} />
      </Card>
      <Card style={{ gap: 6, borderColor: c.primary }}>
        <Strong>What counts under the New Tax Regime</Strong>
        {NEW_REGIME_RULES.allowed.slice(0, 3).map((a) => (
          <Muted key={a} style={{ fontSize: 12 }}>
            • {a}
          </Muted>
        ))}
        <Muted style={{ fontSize: 12 }}>
          Not collected (not deductible under the new regime): {NEW_REGIME_RULES.notAllowed.join('; ')}.
        </Muted>
      </Card>

      <Panel
        title="Proof of investment / income documents"
        subtitle={`HR verifies these against the declared amounts. ${readOnly ? '' : 'Upload one file per document.'}`}>
        {!readOnly && draft.status !== 'Locked' ? (
          <>
            <Select label="Section" value={proofSection} onChange={setProofSection} options={opt(sectionTitles)} />
            <Button title="Upload proof" variant="outline" onPress={uploadProof} />
          </>
        ) : null}
        {DECLARATION_PROOFS[proofSection] && !readOnly ? (
          <Muted style={{ fontSize: 12 }}>
            Expected for this section: {DECLARATION_PROOFS[proofSection].join(' · ')}
          </Muted>
        ) : null}
        {(draft.proofs ?? []).map((p, i) => (
          <View key={`${i}-${p.name}`} style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 8, gap: 4 }}>
            <Strong>{p.name}</Strong>
            <Muted style={{ fontSize: 12 }}>
              {p.section} · {p.uploadedOn}
            </Muted>
            <Wrap>
              <Badge label={p.status} tone={proofTone(p.status)} />
            </Wrap>
            {p.remark ? <Muted style={{ fontSize: 12 }}>{p.remark}</Muted> : null}
          </View>
        ))}
        {(draft.proofs ?? []).length === 0 ? <Muted>No proofs uploaded for {fy} yet.</Muted> : null}
      </Panel>

      {!locked ? (
        <Panel
          title="Add a declaration component"
          subtitle={`Declare an annual amount, or a monthly amount that is applied across all 12 months of ${fy}.`}
          style={{ borderColor: c.primary }}>
          <Select
            label="Section"
            value={addSection}
            onChange={(v) => {
              setAddSection(v);
              setAddComponent('__custom');
            }}
            options={opt(sectionTitles)}
          />
          <Select
            label="Component"
            value={addComponent}
            onChange={setAddComponent}
            options={[...opt(catalogue.map((x) => x.label)), { value: '__custom', label: 'Other (type your own)' }]}
          />
          {addComponent === '__custom' ? (
            <Field
              label="Component name"
              value={customLabel}
              onChangeText={setCustomLabel}
              placeholder="e.g. Interest — post office savings"
            />
          ) : null}
          <Select
            label="Basis"
            value={basis}
            onChange={setBasis}
            options={[
              { value: 'Annual', label: 'Annual amount' },
              { value: 'Monthly', label: 'Monthly × 12 (bulk)' },
            ]}
          />
          <Field
            label="Amount (₹)"
            value={amount}
            onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, ''))}
            keyboardType="numeric"
            placeholder="0"
          />
          <Field label="Details / policy or receipt no." value={note} onChangeText={setNote} placeholder="Optional" />
          <Button title="Add component" onPress={addField} />
          {basis === 'Monthly' && Number(amount) > 0 ? (
            <Muted style={{ fontSize: 12 }}>Will be declared as ₹ {money(Number(amount) * 12)} for the year.</Muted>
          ) : null}
        </Panel>
      ) : null}

      <Panel title="Declarations I have added" subtitle={`Every component currently declared for ${fy}`}>
        <Wrap>
          <Badge label={`${declaredRows.length} component(s) · ₹ ${money(total)}`} tone="muted" />
        </Wrap>
        {declaredRows.length === 0 ? (
          <Muted>Nothing declared yet — add a component above to start your {fy} declaration.</Muted>
        ) : null}
      </Panel>
      {declaredRows.map((r) => (
        <ItemCard
          key={`${r.section}-${r.key}`}
          title={r.label}
          badge={<Badge label={r.key.startsWith('custom.') ? 'Added by me' : 'Standard'} tone="muted" />}
          lines={[
            r.section,
            `Annual ₹ ${money(r.amount)} · Monthly ₹ ${money(Math.round(r.amount / 12))}`,
          ]}
        />
      ))}

      {draft.sections.map((s, si) => (
        <Panel key={s.title} title={s.title} subtitle={s.note}>
          {s.fields.map((f, fi) =>
            locked ? (
              <Line key={f.key} k={f.label} v={`₹ ${money(f.amount)}`} />
            ) : (
              <View key={`${fy}-${f.key}`} style={{ gap: 6 }}>
                <NumberField label={f.label} value={f.amount} onChange={(v) => setFieldAmount(si, fi, v)} />
                {f.key.startsWith('custom.') ? (
                  <Button
                    title={`Remove ${f.label}`}
                    variant="outline"
                    onPress={() => {
                      setDraft((d) => withRemovedField(d, s.title, f.key));
                      say(`${f.label} removed`);
                    }}
                  />
                ) : null}
              </View>
            ),
          )}
        </Panel>
      ))}

      {!locked ? (
        <Buttons>
          <Button title="Save draft" variant="outline" onPress={() => persist('Draft')} />
          <Button title="Submit declaration" onPress={() => persist('Submitted')} />
        </Buttons>
      ) : null}
      {draft.status === 'Locked' && !readOnly ? (
        <Muted>This declaration is locked by payroll for {fy}. Contact HR to reopen it.</Muted>
      ) : null}

      {draft.history.length > 0 ? (
        <Panel title="Declaration history">
          <View>
            {draft.history.map((h, i) => (
              <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.border, paddingVertical: 8 }}>
                <Muted style={{ fontSize: 13 }}>{h.action}</Muted>
                <Strong style={{ fontSize: 13 }}>{h.at}</Strong>
              </View>
            ))}
          </View>
        </Panel>
      ) : null}
    </>
  );
}
