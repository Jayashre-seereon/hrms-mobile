// The three employee dialogs of My Assets: request an asset, return one, report a problem. Mounted only while open.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { toast, KV } from '@/features/assets/asset-parts';
import { AttachmentsInput } from '@/features/travel/attachments';
import { CheckRow, Small } from '@/features/travel/shared';
import { Field, Muted } from '@/ui/components';
import { DateField, Select, toISODate } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  activeIssuanceOf,
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  raiseAssetIssue,
  requestReturn,
  submitAssetRequest,
  useAssetMaster,
} from '@/web/features/assets/data/asset-data';
import { useProjects } from '@/web/features/projects/data/project-data';

const PURPOSES = [
  'Regular work',
  'Replacement for faulty asset',
  'Project / client site',
  'Work from home',
  'Role-based access',
  'Travel',
  'Temporary / loaner',
];
const URGENCIES = ['Low', 'Normal', 'High', 'Critical'];
const DURATIONS = ['Until separation', '1 month', '3 months', '6 months', '12 months'];
const options = (list) => list.map((x) => ({ value: x, label: x }));

export function RequestAssetSheet({ onClose }) {
  const c = useColors();
  const me = useCurrentUser();
  const master = useAssetMaster().filter((t) => t.active);
  const projects = useProjects();
  const [assetType, setAssetType] = useState(master[0]?.name ?? 'Laptop');
  const [urgency, setUrgency] = useState('Normal');
  const [neededBy, setNeededBy] = useState('');
  const [purpose, setPurpose] = useState('Regular work');
  const [project, setProject] = useState('none');
  const [duration, setDuration] = useState('Until separation');
  const [specs, setSpecs] = useState('');
  const [reason, setReason] = useState('');
  const type = master.find((t) => t.name === assetType);
  const today = toISODate(new Date());
  return (
    <Sheet
      visible
      title="Request an asset"
      hint="Routed to your HOD, then HR, then the asset manager who issues it from stock."
      action="Submit request"
      disabled={!reason.trim() || (!!neededBy && neededBy < today)}
      onClose={onClose}
      onAction={() => {
        submitAssetRequest({
          employeeId: me.id,
          assetType,
          kind: type?.kind ?? 'Hardware',
          urgency,
          reason: reason.trim(),
          neededBy: neededBy || undefined,
          purpose,
          specifications: specs.trim() || undefined,
          project: project === 'none' ? undefined : project,
          duration,
        });
        toast('Asset request submitted — tracking approvals now');
        onClose();
      }}>
      <Select
        label="Asset type *"
        value={assetType}
        onChange={setAssetType}
        options={master.map((t) => ({ value: t.name, label: `${t.name} · ${t.kind}` }))}
      />
      <Select label="Purpose *" value={purpose} onChange={setPurpose} options={options(PURPOSES)} />
      <Select label="Urgency" value={urgency} onChange={setUrgency} options={options(URGENCIES)} />
      <View style={{ gap: 6 }}>
        <DateField label="Needed by" value={neededBy} onChange={setNeededBy} minimumDate={new Date(`${today}T00:00:00`)} />
        {neededBy ? (
          <Pressable onPress={() => setNeededBy('')} hitSlop={8}>
            <Small style={{ color: c.primary }}>Clear date</Small>
          </Pressable>
        ) : null}
      </View>
      <Select
        label="Concerned project"
        value={project}
        onChange={setProject}
        options={[
          { value: 'none', label: '—' },
          ...projects.map((p) => ({ value: p.code, label: `${p.code} · ${p.name}` })),
        ]}
      />
      <Select label="Duration needed" value={duration} onChange={setDuration} options={options(DURATIONS)} />
      <View style={{ gap: 4 }}>
        <Field
          label="Preferred specifications"
          value={specs}
          onChangeText={setSpecs}
          placeholder="e.g. 16 GB RAM, 512 GB SSD, 14-inch"
        />
        {type ? <Small>Typical: {type.description}</Small> : null}
      </View>
      <Field
        label="Reason / justification *"
        multiline
        value={reason}
        onChangeText={setReason}
        placeholder="Why do you need this asset and what happens without it?"
      />
    </Sheet>
  );
}

export function ReturnAssetSheet({ asset, issuance, onClose }) {
  const me = useCurrentUser();
  const [remarks, setRemarks] = useState('');
  const [confirm, setConfirm] = useState(false);
  return (
    <Sheet
      visible
      title={`Return ${asset.name}`}
      hint={`${asset.tag} · hand the asset and its accessories to the asset manager. They verify the same checklist as at issue and approve the return (or open a condition issue if something is damaged).`}
      action="Request return"
      disabled={!confirm || !issuance}
      onClose={onClose}
      onAction={() => {
        const r = requestReturn(issuance.id, me, remarks.trim() || undefined);
        toast(r.message);
        onClose();
      }}>
      <KV
        items={[
          ['Return with', (issuance?.accessoriesIssued ?? []).join(', ') || 'No accessories recorded'],
          ['Condition at issue', issuance?.conditionOnIssue ?? asset.condition],
        ]}
      />
      <Field
        label="Anything the checker should know?"
        multiline
        value={remarks}
        onChangeText={setRemarks}
        placeholder="e.g. minor scratch on the lid since day one; charger cable frayed"
      />
      <CheckRow
        label="I have backed up my data and am returning the asset with all accessories listed above."
        checked={confirm}
        onToggle={setConfirm}
      />
    </Sheet>
  );
}

export function ReportIssueSheet({ asset, employeeId, onClose, onRaised }) {
  const me = useCurrentUser();
  const today = toISODate(new Date());
  const [category, setCategory] = useState('Not working / breakdown');
  const [severity, setSeverity] = useState('Medium');
  const [when, setWhen] = useState(today);
  const [desc, setDesc] = useState('');
  const [evidence, setEvidence] = useState([]);
  return (
    <Sheet
      visible
      title={`Report an issue — ${asset.name}`}
      hint={`${asset.tag} · ${asset.serial}. The asset manager assesses the cause; you can follow every step on My Assets.`}
      action="Submit issue"
      disabled={!desc.trim()}
      onClose={onClose}
      onAction={() => {
        const id = raiseAssetIssue(
          {
            assetId: asset.id,
            issuanceId: activeIssuanceOf(asset.id)?.id ?? null,
            employeeId,
            source: 'Employee report',
            category,
            severity,
            description: desc.trim(),
            evidence,
            whenNoticed: when,
          },
          me,
        );
        toast(`Issue ${id} raised — the asset manager has been notified`);
        onRaised(id);
      }}>
      <Select label="What happened *" value={category} onChange={setCategory} options={options(ISSUE_CATEGORIES)} />
      <Select
        label="How badly does it affect your work"
        value={severity}
        onChange={setSeverity}
        options={options(ISSUE_SEVERITIES)}
      />
      {/* No future dates, like the web's max on the date input. */}
      <DateField label="When did you notice it" value={when} onChange={(v) => setWhen(v > today ? today : v)} />
      <Field label="Describe the problem in detail *" multiline value={desc} onChangeText={setDesc} />
      <Muted style={{ fontSize: 12 }}>
        What happened, when, what you were doing, error messages, anything you tried
      </Muted>
      <AttachmentsInput value={evidence} onChange={setEvidence} label="Photos / screenshots" />
    </Sheet>
  );
}
