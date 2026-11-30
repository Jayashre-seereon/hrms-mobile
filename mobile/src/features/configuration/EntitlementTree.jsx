/**
 * Port of the web EntitlementTree in its "config" mode (Configuration): switch anything inside the organisation's
 * module selection off — organisation-wide, or (with `scopeId`) for one company or one branch only. Locked nodes
 * (dashboard, configuration, users & roles) are always on so nobody can lock themselves out.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { ChoiceChip, Heading, Wrap } from '@/features/ops/parts';
import { Card, Field, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  ceilingAllows,
  isEnabled,
  isEnabledAt,
  setConfig,
  setScopeConfig,
} from '@/web/features/organization/data/tenancy';
import { CATALOG_MODULES, featuresOf, isLockedKey } from '@/web/features/platform/data/feature-catalog';

const ACTION_LABELS = {
  'employee.manage': 'Create & edit employees',
  'recruitment.manage': 'Manage recruitment',
  'attendance.lock': 'Lock attendance period',
  'payroll.manage': 'Manage payroll set-up',
  'payroll.run': 'Create payroll run',
  'payroll.approve': 'Approve payroll run',
  'payroll.process': 'Process & pay payroll',
  'statutory.configure': 'Configure statutory rules',
  'filing.generate': 'Generate statutory filings',
  'filing.verify': 'Verify filings',
  'filing.approve': 'Approve filings',
  'filing.file': 'Mark filings as filed',
  'contribution.approve': 'Approve contributions',
  'finance.manage': 'Manage claims & expenditure',
  'performance.manage': 'Manage reviews & appraisals',
  'goal.create': 'Create goals',
  'task.assign': 'Assign tasks',
  'asset.manage': 'Manage asset register',
  'asset.issue': 'Issue assets',
  'asset.request': 'Request assets',
  'asset.approve': 'Approve asset requests',
  'tour.submit': 'Submit tours',
  'tour.hod.decide': 'HOD tour decision',
  'tour.hr.decide': 'HR tour decision',
  'tour.finance.decide': 'Finance tour decision',
  'tour.viewAll': 'View all tours',
  'compoff.redeem': 'Redeem comp-off',
  'compoff.hod.decide': 'HOD comp-off decision',
  'compoff.viewAll': 'View all comp-off',
  'exit.submit': 'Submit resignation',
  'exit.manager.decide': 'Manager exit decision',
  'exit.hr.clearance': 'Exit clearance',
  'exit.hr.approve': 'HR exit approval',
  'exit.notice.configure': 'Configure notice periods',
  'exit.complete': 'Complete separation',
  'exit.viewAll': 'View all exits',
  'role.manage': 'Manage roles',
  'department.manage': 'Manage departments',
  'group.manage': 'Manage companies & branches',
};

/** State of one node: on / locked (and why) / switched off further up. */
function stateOf(tenant, scopeId, key) {
  if (isLockedKey(key)) return { on: true, locked: true, why: 'Always on' };
  if (!ceilingAllows(tenant, key)) {
    const own = key.startsWith('m:')
      ? !tenant.entitlements.modules.includes(key.slice(2))
      : (tenant.entitlements.off ?? []).includes(key);
    return { on: false, locked: true, why: own ? 'Off in Organisation Setup' : 'Parent off in Organisation Setup' };
  }
  if (scopeId) {
    // Company / branch layer: organisation-wide switches are locked here; this layer only narrows further.
    if (!isEnabled(tenant, key)) return { on: false, locked: true, why: 'Off organisation-wide' };
    const own = !(tenant.scopeConfig?.[scopeId] ?? []).includes(key);
    return { on: own, locked: false, parentOff: own && !isEnabledAt(tenant, key, [scopeId]) };
  }
  const own = !(tenant.config?.off ?? []).includes(key);
  return { on: own, locked: false, parentOff: own && !isEnabled(tenant, key) };
}

/** The tabs / actions of a screen as switchable pills; a locked one says why when tapped. */
function Pills({ items }) {
  const c = useColors();
  return (
    <Wrap gap={6}>
      {items.map((p) => (
        <ChoiceChip
          key={p.id}
          label={p.label}
          on={p.state.on}
          strikeOff
          color={p.gold ? c.goldText : undefined}
          disabled={p.disabled && !p.state.locked}
          dim={p.state.locked}
          onPress={() => {
            if (p.state.locked) Alert.alert(p.label, p.state.why);
            else if (!p.disabled) p.onToggle(!p.state.on);
          }}
        />
      ))}
    </Wrap>
  );
}

export function EntitlementTree({ tenant, scopeId = null }) {
  const c = useColors();
  const [open, setOpen] = useState({});
  const [q, setQ] = useState('');
  const state = (key) => stateOf(tenant, scopeId, key);
  const toggle = (key, on) => {
    if (scopeId) setScopeConfig(tenant.id, scopeId, key, on);
    else setConfig(tenant.id, key, on);
  };
  const term = q.trim().toLowerCase();
  const modules = !term
    ? CATALOG_MODULES
    : CATALOG_MODULES.filter(
        (m) =>
          m.name.toLowerCase().includes(term) ||
          m.screens.some(
            (s) =>
              s.name.toLowerCase().includes(term) ||
              featuresOf(s.route).some((f) => f.label.toLowerCase().includes(term)),
          ),
      );
  const onCount = CATALOG_MODULES.filter((m) => state(`m:${m.key}`).on).length;

  return (
    <View style={{ gap: 12 }}>
      <Muted style={{ fontSize: 12 }}>
        {onCount} of {CATALOG_MODULES.length} modules on ·{' '}
        {scopeId
          ? 'Switch anything off for this company or branch only. Items switched off organisation-wide are locked here.'
          : 'Switch anything off for the whole organisation. Items switched off in Organisation Setup are locked here.'}
      </Muted>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Find a module, screen or tab" />
      {modules.map((m) => {
        const mk = `m:${m.key}`;
        const st = state(mk);
        const expanded = open[m.key] ?? Boolean(term);
        return (
          <Card key={m.key} style={{ gap: 10, backgroundColor: st.on ? c.card : c.mutedBg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable
                onPress={() => setOpen((p) => ({ ...p, [m.key]: !expanded }))}
                accessibilityLabel={expanded ? `Collapse ${m.name}` : `Expand ${m.name}`}
                accessibilityState={{ expanded }}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name={expanded ? 'chevron-down' : 'chevron-forward'} size={18} color={c.muted} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Heading style={{ fontSize: 14 }}>{m.name}</Heading>
                  <Muted numberOfLines={1} style={{ fontSize: 12 }}>
                    {m.description}
                  </Muted>
                </View>
              </Pressable>
              <Switch
                value={st.on}
                disabled={st.locked}
                onValueChange={(v) => toggle(mk, v)}
                accessibilityLabel={`${m.name} module`}
              />
            </View>
            {st.locked ? (
              <Wrap>
                <Badge label={st.why} tone="muted" />
              </Wrap>
            ) : null}
            {expanded ? (
              <View style={{ gap: 12, borderTopWidth: 0.5, borderTopColor: c.border, paddingTop: 10 }}>
                {m.screens.map((s) => {
                  const sk = `s:${s.route}`;
                  const ss = state(sk);
                  const feats = featuresOf(s.route);
                  const dim = !st.on || ss.parentOff;
                  return (
                    <View key={s.route} style={{ gap: 6, opacity: dim ? 0.6 : 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Heading style={{ fontSize: 13, fontWeight: '600' }}>
                            {s.name}
                            {ss.locked && ss.why === 'Always on' ? '  (always on)' : ''}
                          </Heading>
                          <Muted style={{ fontSize: 11 }}>{s.route}</Muted>
                          {ss.locked && ss.why !== 'Always on' ? (
                            <Muted style={{ fontSize: 11 }}>{ss.why}</Muted>
                          ) : null}
                        </View>
                        <Switch
                          value={ss.on}
                          disabled={ss.locked || !st.on}
                          onValueChange={(v) => toggle(sk, v)}
                          accessibilityLabel={`${s.name} screen`}
                        />
                      </View>
                      {feats.length > 0 && !isLockedKey(sk) ? (
                        <Pills
                          items={feats.map((f) => {
                            const fk = `t:${s.route}#${f.value}`;
                            const fs = state(fk);
                            return {
                              id: f.value,
                              label: f.label,
                              state: fs,
                              disabled: fs.locked || !st.on || !ss.on,
                              onToggle: (v) => toggle(fk, v),
                            };
                          })}
                        />
                      ) : null}
                    </View>
                  );
                })}
                {m.actions.length > 0 ? (
                  <View style={{ gap: 6 }}>
                    <Muted style={{ fontSize: 11, fontWeight: '700' }}>ACTIONS</Muted>
                    <Pills
                      items={m.actions.map((a) => {
                        const ak = `a:${a}`;
                        const as = state(ak);
                        return {
                          id: a,
                          label: ACTION_LABELS[a] ?? a,
                          state: as,
                          gold: true,
                          disabled: as.locked || !st.on,
                          onToggle: (v) => toggle(ak, v),
                        };
                      })}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </Card>
        );
      })}
      {modules.length === 0 ? <Muted>No module, screen or tab matches.</Muted> : null}
    </View>
  );
}
