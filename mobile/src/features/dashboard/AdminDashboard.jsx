import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { attendanceToday, dashboardPeople, grievanceStats, payrollSummary } from '@/api/admin/dashboard';
import { canBulkImportEmployees } from '@/api/admin/employees-import';
import { loadEmployeeHolidays } from '@/api/holidays';
import { listPromotions } from '@/api/movements';
import { useMenuGroups } from '@/features/nav/menu';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { displayName, useSession } from '@/store/session';
import { Button, Muted } from '@/ui/components';
import { CompanyBanner } from '@/ui/CompanyBanner';
import { Hero, Pill, Progress, QuickAction, SectionHeader, StatTile } from '@/ui/dashboard';
import { fmtDate } from '@/ui/format';
import { toISODate } from '@/ui/kit';
import { SuperTopBar } from '@/ui/SuperTopBar';
import { useColors } from '@/ui/theme';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { upcomingAnniversaries, upcomingBirthdays, upcomingRetirements } from './celebrations';
import DashboardCharts from './DashboardCharts';
import { ComplianceStatus, PendingApprovals } from './DashboardLists';
import { dashboardLink } from './links';
import Panel from './Panel';
import { useDashboardSamples } from './useDashboardSamples';

const money = (v) => (v == null ? '—' : `₹${Math.round(v).toLocaleString('en-IN')}`);
const TONES = ['primary', 'info', 'orange', 'violet', 'gold', 'warning', 'danger'];
const ADMIN_GROUPS = ['admin', 'people', 'time-admin', 'payroll-admin', 'org'];
/** Promotion statuses that are still moving (web PROMOTION_IN_PROGRESS). */
const IN_PROGRESS = ['SENT_TO_EMPLOYEE', 'SCHEDULED', 'QUERY_RAISED', 'QUERY_RESOLVED'];
const statusTone = (s = '') =>
  /paid|approved|processed/i.test(s)
    ? 'primary'
    : /reject|fail/i.test(s)
      ? 'danger'
      : /pending/i.test(s)
        ? 'warning'
        : 'info';
const inDays = (n) => (n === 0 ? 'Today' : `${n}d`);

/** A short "name · detail … when" list with an empty line (web CelebrationsWidget cards). */
function People({ title, icon, rows, empty, detail, when }) {
  const c = useColors();
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={icon} size={18} color={c.primary} />
        <Text style={{ color: c.text, fontWeight: '800', flex: 1 }}>{title}</Text>
        {rows.length ? <Pill label={String(rows.length)} tone="primary" /> : null}
      </View>
      {rows.length ? null : <Muted>{empty}</Muted>}
      {rows.map((p) => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: c.text, fontWeight: '600' }}>
              {p.name}
            </Text>
            <Muted style={{ fontSize: 12 }}>{detail(p)}</Muted>
          </View>
          <Text style={{ color: c.primary, fontWeight: '700', fontSize: 12.5 }}>{when(p)}</Text>
        </View>
      ))}
    </Panel>
  );
}

/**
 * Company dashboard (web DashboardView): the cards the web reads from the backend, then the charts, compliance status
 * and pending approvals the web computes from its own stores. Each part follows the web's screen access (canOpen).
 */
export default function AdminDashboard({ home = false }) {
  const c = useColors();
  const router = useRouter();
  const { hasModule, role, isOrgMode, isSuperAdmin, can } = useAccess();
  const me = useSession((s) => s.me);
  const companyName = useSession((s) => s.scopeCompanyName);
  const companyId = useSession((s) => s.scopeCompanyId);
  const groups = useMenuGroups().filter((g) => isSuperAdmin || ADMIN_GROUPS.includes(g.key));
  const today = toISODate(new Date());
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('auto');
    }, []),
  );
  const webRole = useCurrentUser().role;
  const opens = (path) => canOpen(webRole, path);
  const samples = useDashboardSamples();
  // Each card loads on its own and only when its module is on for the company (web: permitted_modules) — no 403s.
  const showEmployees = hasModule('employee');
  const showAttendance = hasModule('attendance');
  const showPayroll = hasModule('payroll');
  const showGrievances = !isSuperAdmin && hasModule('helpdesk');
  const showHolidays = hasModule('attendance', 'leave');
  const people = useQuery({
    queryKey: ['admin', 'dash', 'people', companyId],
    queryFn: dashboardPeople,
    enabled: showEmployees,
  });
  const att = useQuery({
    queryKey: ['admin', 'dash', 'attendance', today],
    queryFn: () => attendanceToday(today),
    enabled: showAttendance,
  });
  const pay = useQuery({ queryKey: ['admin', 'dash', 'payroll'], queryFn: payrollSummary, enabled: showPayroll });
  const promotions = useQuery({
    queryKey: ['admin', 'dash', 'promotions'],
    queryFn: () => listPromotions(),
    enabled: showEmployees,
  });
  const holidays = useQuery({
    queryKey: ['admin', 'dash', 'holidays', companyId],
    queryFn: () => loadEmployeeHolidays(),
    enabled: showHolidays,
  });
  const griev = useQuery({
    queryKey: ['admin', 'dash', 'grievances'],
    queryFn: grievanceStats,
    enabled: showGrievances,
  });
  const queries = [people, att, pay, promotions, holidays, griev];
  const enabled = [showEmployees, showAttendance, showPayroll, showEmployees, showHolidays, showGrievances];
  const refreshing = queries.some((q) => q.isRefetching);
  const onRefresh = () => queries.forEach((q, i) => enabled[i] && q.refetch());
  const a = att.data;
  const latest = pay.data?.latest;
  const staff = people.data?.people ?? [];
  const moving = promotions.data?.filter((p) => IN_PROGRESS.includes(p.status)).length;
  const upcoming = (holidays.data ?? []).filter((h) => h.date >= today).slice(0, 4);
  const firstName = String(displayName(me)).split(' ')[0];
  const canAdd = showEmployees && canBulkImportEmployees(role, can);
  const canAnnounce = opens('/org/announcements');
  /** Opens a web screen's mobile route; nothing for a screen the app does not have yet. */
  const go = (path) => {
    const href = dashboardLink(webRole, path);
    return href ? () => router.push(href) : undefined;
  };
  const announce =
    go('/org/announcements') ??
    (() => Alert.alert('New announcement', 'Announcements are not in the app yet. Publish them from the web.'));

  return (
    <View style={{ flex: 1, backgroundColor: c.screen }}>
      <Stack.Screen options={{ headerShown: false, title: 'Dashboard' }} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" colors={[c.primary]} />
        }>
        <Hero
          name={displayName(me)}
          subtitle={['Admin dashboard', companyName || role.replace(/_/g, ' ').toLowerCase()]
            .filter(Boolean)
            .join(' · ')}
          topBar={isSuperAdmin ? <SuperTopBar /> : undefined}
          right={
            !home && router.canGoBack() ? (
              <Ionicons
                name="close"
                size={24}
                color="#FFFFFFCC"
                onPress={() => router.back()}
                style={{ width: 40, textAlign: 'right' }}
              />
            ) : undefined
          }
        />

        <View style={styles.body}>
          {/* Today at a glance — overlaps the hero */}
          <Panel style={{ marginTop: -40 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '800', flexShrink: 1 }}>
                {isOrgMode ? 'Organisation' : `Welcome back, ${firstName}`}
              </Text>
              {a?.percent != null ? <Pill label={`${a.percent}% present`} tone="primary" icon="trending-up" /> : null}
            </View>
            {isOrgMode ? (
              <>
                <Muted>You are at organisation level. Pick a company to see its attendance, people and payroll.</Muted>
                <Button title="Pick a company" onPress={() => router.push('/company-picker')} />
              </>
            ) : showAttendance ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
                  <Text style={{ color: c.text, fontSize: 34, fontWeight: '800' }}>{a?.present ?? '—'}</Text>
                  <Muted style={{ marginBottom: 7 }}>{a?.total ? `of ${a.total} employees present` : 'present'}</Muted>
                </View>
                <Progress value={a?.total ? (a.present ?? 0) / a.total : 0} />
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <Legend color={c.danger} label="Absent" value={a?.absent} />
                  <Legend color={c.violet} label="On leave" value={a?.onLeave} />
                </View>
              </>
            ) : hasModule('attendance') ? null : (
              <Muted>Attendance module is not enabled for this company.</Muted>
            )}
            {canAnnounce && !isOrgMode ? (
              <Button title="New announcement" variant="outline" onPress={announce} />
            ) : null}
            {canAdd && !isOrgMode ? (
              <Button title="Add Employee" onPress={() => router.push('/admin/employees/new')} />
            ) : null}
          </Panel>

          {isSuperAdmin ? <CompanyBanner rounded /> : null}
          {isOrgMode ? null : (
            <CompanyScopeNotice message="Pick a company to see its figures — without one the cards below may be empty." />
          )}

          {/* KPIs (web order) */}
          <View style={styles.tiles}>
            {showEmployees ? (
              <StatTile
                icon="people-outline"
                label="Total Employees"
                value={people.data?.total ?? (people.isLoading ? null : '—')}
                hint={companyName || undefined}
                tone="primary"
                onPress={() => router.push('/admin/employees')}
              />
            ) : null}
            {showAttendance ? (
              <StatTile
                icon="time-outline"
                label="Present Today"
                value={a?.present ?? (att.isLoading ? null : '—')}
                hint={a?.percent != null ? `${a.percent}% present` : undefined}
                tone="primary"
                onPress={() => router.push('/admin/attendance')}
              />
            ) : null}
            {showAttendance ? (
              <StatTile
                icon="airplane-outline"
                label="On Leave Today"
                value={a?.onLeave ?? (att.isLoading ? null : '—')}
                hint={a?.onLeave ? 'on approved leave' : 'no approved leave today'}
                tone="gold"
                onPress={() => router.push('/leave/approvals')}
              />
            ) : null}
            {showPayroll ? (
              <StatTile
                icon="wallet-outline"
                label="Payroll (latest run)"
                value={latest ? money(latest.net) : pay.isLoading ? null : '—'}
                hint={latest ? `${latest.period} · ${latest.status}` : 'no runs'}
                tone="primary"
                onPress={() => router.push('/admin/payroll-runs')}
              />
            ) : null}
            {showEmployees ? (
              <StatTile
                icon="trending-up-outline"
                label="Promotions in progress"
                value={moving ?? (promotions.isLoading ? null : '—')}
                hint={promotions.data ? `${promotions.data.length} in cycle` : undefined}
                tone="gold"
                onPress={() => router.push('/movements/manage')}
              />
            ) : null}
            {!isOrgMode && opens('/org/exits') ? (
              <StatTile
                icon="person-remove-outline"
                label="Resignations"
                value={samples.inNotice}
                hint="in exit process"
                tone="danger"
                onPress={go('/org/exits')}
              />
            ) : null}
            {!isOrgMode && canAnnounce ? (
              <StatTile
                icon="megaphone-outline"
                label="Announcements"
                value={samples.announcementCount}
                hint="published"
                tone="info"
                onPress={go('/org/announcements')}
              />
            ) : null}
            {showGrievances ? (
              <StatTile
                icon="chatbubbles-outline"
                label="Open grievances"
                value={griev.data?.totalOpen}
                hint={griev.data?.slaBreached ? `${griev.data.slaBreached} SLA breached` : undefined}
                tone="orange"
                onPress={() => router.push('/admin/grievances')}
              />
            ) : null}
            {!isSuperAdmin && showPayroll ? (
              <StatTile
                icon="hourglass-outline"
                label="Awaiting approval"
                value={pay.data?.awaiting ?? (pay.isLoading ? null : 0)}
                tone="gold"
                onPress={() => router.push('/admin/payroll-runs')}
              />
            ) : null}
          </View>

          {/* Payroll */}
          {showPayroll && latest ? (
            <>
              <SectionHeader title="Payroll" action="All runs" onAction={() => router.push('/admin/payroll-runs')} />
              <Panel>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={[styles.bigIcon, { backgroundColor: c.goldSoft }]}>
                    <Ionicons name="wallet-outline" size={24} color={c.goldText} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Muted style={{ fontSize: 12.5 }}>Latest run · {latest.period}</Muted>
                    <Text style={{ color: c.text, fontSize: 20, fontWeight: '800' }}>{money(latest.net)}</Text>
                    <Muted style={{ fontSize: 12 }}>Net pay</Muted>
                  </View>
                  <Pill label={latest.status} tone={statusTone(latest.status)} />
                </View>
              </Panel>
            </>
          ) : null}

          {/* Every admin screen, grouped like the web sidebar (web: module explorer) */}
          {isOrgMode
            ? null
            : groups.map((g) => (
                <View key={g.key} style={{ gap: 10 }}>
                  <SectionHeader title={g.label} />
                  <Panel style={{ paddingHorizontal: 6 }}>
                    <View style={styles.qaGrid}>
                      {g.items
                        .filter((i) => i.href !== '/')
                        .map((i, idx) => (
                          <QuickAction
                            key={i.href}
                            icon={i.icon}
                            label={i.label}
                            tone={TONES[idx % TONES.length]}
                            onPress={() => router.push(i.href)}
                          />
                        ))}
                    </View>
                  </Panel>
                </View>
              ))}

          {/* Celebrations, from the employees' date of birth and joining date */}
          {!isOrgMode && !people.isLoading ? (
            <>
              <SectionHeader title="Celebrations" />
              <People
                title="Birthdays"
                icon="gift-outline"
                rows={upcomingBirthdays(staff)}
                empty="No birthdays in the next 7 days."
                detail={(p) => `${p.dept} · turning ${p.age}`}
                when={(p) => inDays(p.daysAway)}
              />
              <People
                title="Work Anniversaries"
                icon="ribbon-outline"
                rows={upcomingAnniversaries(staff)}
                empty="No anniversaries in the next 7 days."
                detail={(p) => `${p.dept} · ${p.years} year${p.years === 1 ? '' : 's'}`}
                when={(p) => inDays(p.daysAway)}
              />
              <People
                title="Approaching Retirement"
                icon="hourglass-outline"
                rows={upcomingRetirements(staff)}
                empty="No retirements in the next 90 days."
                detail={(p) => `${p.dept} · ${fmtDate(p.date.toISOString())}`}
                when={(p) => inDays(p.daysAway)}
              />
            </>
          ) : null}

          {isOrgMode ? null : (
            <Panel>
              <Text style={{ color: c.text, fontWeight: '800' }}>Sample data — not from your server</Text>
              <Muted>
                The charts, compliance status, pending approvals, resignations and announcements use the same sample
                data as the web. The cards above come from your server.
              </Muted>
            </Panel>
          )}
          {isOrgMode ? null : <DashboardCharts role={webRole} data={samples} />}

          {!isOrgMode && opens('/org/compliance') ? (
            <ComplianceStatus role={webRole} rows={samples.complianceRows} />
          ) : null}

          {!isOrgMode && showHolidays ? (
            <>
              <SectionHeader title="Upcoming holidays" />
              <Panel>
                {holidays.isLoading ? <Muted>Loading…</Muted> : null}
                {!holidays.isLoading && !upcoming.length ? <Muted>No upcoming holidays.</Muted> : null}
                {upcoming.map((h) => (
                  <View key={`${h.date}-${h.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.text, fontWeight: '600' }}>{h.name}</Text>
                      <Muted style={{ fontSize: 12 }}>{fmtDate(`${h.date}T00:00:00`)}</Muted>
                    </View>
                    {h.type ? <Pill label={h.type} tone="info" /> : null}
                  </View>
                ))}
              </Panel>
            </>
          ) : null}

          {isOrgMode ? null : <PendingApprovals role={webRole} items={samples.pendingApprovals} />}
        </View>
      </ScrollView>
    </View>
  );
}

function Legend({ color, label, value }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Muted style={{ fontSize: 13 }}>{label}</Muted>
      <Text style={{ color: c.text, fontWeight: '800' }}>{value ?? '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, gap: 14 },
  bigIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  qaGrid: { flexDirection: 'row', flexWrap: 'wrap' },
});
