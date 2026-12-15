/**
 * Cards of the employee dashboard (SelfDashboard), drawn like the web MyDashboardView: neutral panels with the title
 * inside, a muted "Action ›" link, colour only for icons that carry meaning. Everything here comes from the server:
 * leave, the published payslips, promotions and the published notices.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { getMyMovements } from '@/api/movements';
import { getPoliciesCirculars } from '@/api/notices';
import { getMyPayslipMonths, money } from '@/api/payslips';
import Panel from '@/features/dashboard/Panel';
import { useAccess } from '@/lib/access';
import { profileOf } from '@/store/session';
import { fmtDate } from '@/ui/format';
import { useColors } from '@/ui/theme';

const number = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
export const round = (v) => Math.round(v * 100) / 100;

/** Server data the extra dashboard cards need: the published payslips (last net pay) and the reporting manager. */
export function useDashboardExtras({ me, enabled, hasModule }) {
  const employeeId = profileOf(me).employee_id;
  const pay = enabled && Boolean(employeeId) && hasModule('payroll');
  const payslips = useQuery({
    queryKey: ['payslips', 'months', employeeId],
    queryFn: () => getMyPayslipMonths(employeeId),
    enabled: pay,
  });
  const record = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord(), enabled });
  const rec = record.data?.record ?? record.data;
  return {
    queries: [...(pay ? [payslips] : []), ...(enabled ? [record] : [])],
    payslips: payslips.data ?? [],
    managerName: rec?.reporting_manager?.name ?? null,
  };
}

/**
 * GET /leave/balances/me rows → { name, code, entitled, used, pending, available } per type (same as the web).
 * Unpaid leave (LOP) is left out: the backend sends 999 as "unlimited".
 */
export function balanceLines(balances) {
  return (balances ?? [])
    .map((b) => {
      const entitled = number(b.entitled ?? b.total ?? b.allocated) ?? 0;
      const used = number(b.used) ?? 0;
      const pending = number(b.pending) ?? 0;
      const raw = number(b.available ?? b.balance);
      return {
        name: String(b.leave_type_name ?? b.type ?? b.leave_type ?? b.code ?? 'Leave'),
        code: b.code ?? '',
        entitled,
        used,
        pending,
        available: raw == null ? Math.max(0, entitled - used - pending) : raw,
      };
    })
    .filter((l) => l.available < 999);
}

/** Dashboard card: title (and subtitle) inside, optional muted "Action ›" link on the right. */
export function DashPanel({ title, subtitle, action, onAction, children, style }) {
  const c = useColors();
  return (
    <Panel style={[{ gap: 14 }, style]}>
      {title ? (
        <View style={styles.head}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{title}</Text>
            {subtitle ? <Text style={{ color: c.muted, fontSize: 12 }}>{subtitle}</Text> : null}
          </View>
          {action ? (
            <Pressable onPress={onAction} hitSlop={10} style={styles.link} accessibilityRole="link">
              <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '600' }}>{action}</Text>
              <Ionicons name="chevron-forward" size={13} color={c.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </Panel>
  );
}

function Kpi({ icon, label, value, sub, onPress }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
        <View style={[styles.iconBox, { backgroundColor: c.primarySoft }]}>
          <Ionicons name={icon} size={20} color={c.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 22, fontWeight: '800', marginTop: 1 }}>
            {value}
          </Text>
          {sub ? (
            <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12, marginTop: 1 }}>
              {sub}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={16} color={c.muted} />
      </Panel>
    </Pressable>
  );
}

/** Present days, leave balance and last net pay, one full-width card each (the web stacks them on a phone). */
export function DashboardKpis({ summary, balances, payslips }) {
  const router = useRouter();
  const { hasModule } = useAccess();
  const lines = balanceLines(balances);
  const total = lines.reduce((s, l) => s + l.entitled, 0);
  const used = lines.reduce((s, l) => s + l.used + l.pending, 0);
  const lastPaid = [...payslips].sort((a, b) => String(b.month).localeCompare(String(a.month)))[0];
  return (
    <View style={{ gap: 10 }}>
      {hasModule('attendance') ? (
        <Kpi
          icon="calendar-outline"
          label="Present days"
          value={summary ? String(summary.present_days ?? 0) : '—'}
          sub={summary ? `${summary.absent_days ?? 0} absent · ${summary.leave_days ?? 0} leave` : undefined}
          onPress={() => router.push('/attendance/history')}
        />
      ) : null}
      {hasModule('leave') ? (
        <Kpi
          icon="airplane-outline"
          label="Leave balance"
          value={lines.length ? `${round(total - used)} days` : '—'}
          sub={lines.length ? `${round(used)} of ${round(total)} used` : undefined}
          onPress={() => router.navigate('/leave')}
        />
      ) : null}
      {hasModule('payroll') ? (
        <Kpi
          icon="wallet-outline"
          label="Last net pay"
          value={lastPaid?.net_pay != null ? money(lastPaid.net_pay) : '—'}
          sub={lastPaid ? (lastPaid.label ?? lastPaid.month) : 'No processed payroll yet'}
          onPress={() => router.push('/payslips')}
        />
      ) : null}
    </View>
  );
}

const up = (v) => String(v ?? '').toUpperCase();

/** The latest effective promotion and one still in progress (GET /emp/movements). Hidden when there is none. */
export function AppraisalOutcomeCard() {
  const c = useColors();
  const router = useRouter();
  const query = useQuery({ queryKey: ['movements', 'mine'], queryFn: getMyMovements });
  const promos = (query.data?.promotions ?? []).filter((p) => !['CANCELLED', 'REJECTED', 'DRAFT'].includes(up(p.status)));
  const done = promos
    .filter((p) => up(p.status) === 'EFFECTIVE')
    .sort((x, y) => String(y.effective_from ?? '').localeCompare(String(x.effective_from ?? '')))[0];
  const live = promos.find((p) => up(p.status) !== 'EFFECTIVE');
  if (!done && !live) return null;
  const grade = (p) => (p.from_grade || p.to_grade ? `Grade ${p.from_grade ?? '—'} → ${p.to_grade ?? '—'}` : '');
  return (
    <DashPanel title="Promotion" action="Open" onAction={() => router.push('/movements')}>
      {done ? (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={[styles.iconBox, { backgroundColor: c.goldSoft }]}>
            <Ionicons name="ribbon-outline" size={20} color={c.goldText} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 14 }}>
              {done.to_designation ?? '—'}
              <Text style={{ color: c.muted, fontWeight: '400' }}> · promoted from {done.from_designation ?? '—'}</Text>
            </Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>
              {[`Effective ${fmtDate(done.effective_from)}`, grade(done), done.letter_ref && `${done.letter_type ?? 'Letter'} ${done.letter_ref}`]
                .filter(Boolean)
                .join('  ·  ')}
            </Text>
          </View>
        </View>
      ) : null}
      {live ? (
        <View style={[styles.liveRow, { backgroundColor: c.mutedBg }]}>
          <Text style={{ flex: 1, color: c.text, fontSize: 12.5 }}>
            Promotion to <Text style={{ fontWeight: '700' }}>{live.to_designation ?? '—'}</Text>
            {live.purpose ? ` · ${live.purpose}` : ''}
          </Text>
          <View style={[styles.badge, { borderColor: c.border }]}>
            <Text style={{ color: c.muted, fontSize: 11, fontWeight: '700' }}>{live.status}</Text>
          </View>
        </View>
      ) : null}
    </DashPanel>
  );
}

/** The newest policies and circulars HR published (GET /documents/policies-circulars). Hidden when there are none. */
export function NoticesCard() {
  const c = useColors();
  const router = useRouter();
  const { hasModule } = useAccess();
  const query = useQuery({ queryKey: ['policies-circulars'], queryFn: () => getPoliciesCirculars() });
  const notices = (query.data ?? []).slice(0, 4);
  if (!notices.length) return null;
  return (
    <DashPanel
      title="Notices & circulars"
      action={hasModule('engagement') ? 'View all' : undefined}
      onAction={() => router.push('/notices')}>
      <View>
        {notices.map((d, i) => (
          <View
            key={d.id}
            style={[
              { paddingVertical: 10, gap: 3 },
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border },
              i === 0 && { paddingTop: 0 },
            ]}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
              <Text style={{ flex: 1, color: c.text, fontWeight: '600', fontSize: 13.5 }}>{d.document_name}</Text>
              <Text style={{ color: c.muted, fontSize: 11.5 }}>{d.effective_date ? fmtDate(d.effective_date) : ''}</Text>
            </View>
            {d.category ? (
              <View style={[styles.badge, { borderColor: c.border, alignSelf: 'flex-start' }]}>
                <Text style={{ color: c.muted, fontSize: 10.5, fontWeight: '700' }}>{d.category}</Text>
              </View>
            ) : null}
            {d.description ? (
              <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12 }}>
                {d.description}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </DashPanel>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingTop: 1 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
});
