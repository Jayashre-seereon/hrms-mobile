import { View } from 'react-native';
import { Card, Muted, Row } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { inr } from '@/web/lib/store';
import { AttachmentChips } from './Attachments';
import { Panel, Strong, Wrap } from './parts';

const MONEY = ['amount', 'premium', 'deduction'];
const LABELS = {
  id: 'Policy reference',
  tpa: 'TPA',
  insurer: 'Insurer',
  insurerContact: 'Insurer helpline',
  amount: 'Sum insured',
  roomRentLimit: 'Room rent limit',
  copay: 'Co-pay',
  nomineeRelation: 'Nominee relation',
  validFrom: 'Valid from',
  validTo: 'Valid to',
  premium: 'Annual premium',
  deduction: 'Monthly deduction',
  dateOfBirth: 'Date of birth',
};
const SECTIONS = [
  [
    'Cover',
    ['id', 'type', 'category', 'amount', 'roomRentLimit', 'copay', 'validFrom', 'validTo', 'status'],
  ],
  ['Insurer', ['insurer', 'policyNumber', 'tpa', 'insurerContact']],
  ['Premium', ['premium', 'deduction']],
  [
    'Insured & nominee',
    [
      'employee',
      'department',
      'designation',
      'branch',
      'dateOfBirth',
      'contact',
      'nominee',
      'nomineeRelation',
      'dependents',
    ],
  ],
  ['Documents & remarks', ['documents', 'remarks']],
];
const humanise = (k) =>
  k
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());

function Value({ name, value }) {
  const label = LABELS[name] ?? humanise(name);
  if (name === 'documents')
    return (
      <View style={{ gap: 6, paddingVertical: 6 }}>
        <Muted style={{ fontSize: 12 }}>{label}</Muted>
        {value?.length ? <AttachmentChips names={value} context={label} /> : <Strong>—</Strong>}
      </View>
    );
  return <Row label={label} value={MONEY.includes(name) && typeof value === 'number' ? inr(value) : value} />;
}

/** The employee's view of a policy (web RecordDetailDialog on /emp/reimbursements). */
export function MyPolicy({ policy }) {
  const used = new Set(['empId', ...SECTIONS.flatMap(([, keys]) => keys)]);
  const rest = Object.keys(policy).filter((k) => !used.has(k));
  const sections = rest.length ? [...SECTIONS, ['Other details', rest]] : SECTIONS;
  return (
    <>
      <Card style={{ gap: 6 }}>
        <Strong style={{ fontSize: 17 }}>
          {policy.id} · {policy.type}
        </Strong>
        <Muted style={{ fontSize: 12 }}>
          {policy.insurer} · policy {policy.policyNumber} · {policy.category}
        </Muted>
        <Wrap>
          <Badge label={policy.status} tone={policy.status === 'Active' ? 'primary' : 'danger'} />
        </Wrap>
      </Card>
      {sections.map(([title, keys]) => (
        <Panel key={title} title={title}>
          <View>
            {keys
              .filter((k) => k in policy)
              .map((k) => (
                <Value key={k} name={k} value={policy[k]} />
              ))}
          </View>
        </Panel>
      ))}
    </>
  );
}

/** The organisation view of a policy (web InsuranceTab detail dialog). */
export function OrgPolicy({ policy: d }) {
  const rows = [
    ['Employee', `${d.employee} (${d.empId})`],
    ['Department', d.department],
    ['Designation', d.designation],
    ['Branch', d.branch],
    ['Contact', d.contact],
    ['Date of birth', d.dateOfBirth],
    ['Insurer', d.insurer],
    ['Policy number', d.policyNumber],
    ['TPA', d.tpa],
    ['Helpline', d.insurerContact],
    ['Category', d.category],
    ['Sum insured', inr(d.amount)],
    ['Annual premium', inr(d.premium)],
    ['Monthly deduction', inr(d.deduction)],
    ['Room rent limit', d.roomRentLimit],
    ['Co-pay', d.copay],
    ['Nominee', `${d.nominee || '—'} ${d.nomineeRelation ? `(${d.nomineeRelation})` : ''}`],
    ['Dependents', d.dependents],
    ['Validity', `${d.validFrom} → ${d.validTo}`],
    ['Documents', d.documents.join(', ') || '—'],
    ['Remarks', d.remarks],
  ];
  return (
    <>
      <Card style={{ gap: 6 }}>
        <Strong style={{ fontSize: 17 }}>
          {d.type} — {d.employee}
        </Strong>
        <Muted style={{ fontSize: 12 }}>
          {d.insurer} · Policy {d.policyNumber}
        </Muted>
      </Card>
      <Card style={{ gap: 0 }}>
        {rows.map(([label, value]) => (
          <Row key={label} label={label} value={value} />
        ))}
      </Card>
    </>
  );
}
