/** The charts of the web company dashboard, with the same visibility rules (a card follows screen access). */
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Muted } from '@/ui/components';
import { BarList, StackedBarList } from '@/ui/charts';
import { SectionHeader } from '@/ui/dashboard';
import { useColors } from '@/ui/theme';
import { canOpen } from '@/web/features/auth/data/auth-session';
import { ATTENDANCE_MONTH } from '@/web/features/attendance/data/attendance-data';
import { periodLabel } from '@/web/features/payroll/data/payroll-engine';
import { dashboardLink } from './links';
import Panel from './Panel';

const compact = (v) =>
  Math.abs(v) >= 100000
    ? `${(v / 100000).toFixed(1)}L`
    : Math.abs(v) >= 1000
      ? `${(v / 1000).toFixed(0)}k`
      : String(v);
const inrShort = (v) => `₹ ${compact(v)}`;
const total = (rows) => rows.reduce((s, d) => s + d.value, 0);
/** Value with its share of the whole (the web donut's tooltip). */
const share = (rows, format = String) => {
  const sum = total(rows);
  return (v) => `${format(v)} (${sum ? Math.round((v / sum) * 100) : 0}%)`;
};
const Donut = ({ data, format }) => <BarList data={data} format={share(data, format)} />;

/** Month names for the payroll trend; the full period (then a number) where a short name would repeat. */
function monthNames(rows) {
  const short = rows.map((r) => periodLabel(r.period).slice(0, 3));
  const names = new Set(short).size === short.length ? short : rows.map((r) => periodLabel(r.period));
  return names.map((n, i) => {
    const before = names.slice(0, i).filter((x) => x === n).length;
    return before ? `${n} (${before + 1})` : n;
  });
}

function ChartCard({ title, subtitle, href, children }) {
  const c = useColors();
  const router = useRouter();
  return (
    <Panel>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>{title}</Text>
          {subtitle ? <Muted style={{ fontSize: 12 }}>{subtitle}</Muted> : null}
        </View>
        {href ? (
          <Pressable onPress={() => router.push(href)} hitSlop={8} accessibilityLabel={`Open ${title}`}>
            <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 }}>Open</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </Panel>
  );
}

export default function DashboardCharts({ role, data: d }) {
  const c = useColors();
  const link = (path) => dashboardLink(role, path);
  const opens = (path) => canOpen(role, path);
  // Data visibility follows screen access, as in the web.
  const seesPayroll = opens('/org/finance') || opens('/org/payroll-reports');
  const seesHiring = opens('/org/recruitment');
  const seesExits = opens('/org/exits');
  const seesAssets = opens('/org/assets');
  const seesPeople = opens('/org/employees') || opens('/org/team');

  const trendNames = monthNames(d.payrollTrend);

  return (
    <>
      <SectionHeader title="Analytics" />

      {seesPeople ? (
        <>
          <ChartCard
            title="Headcount by department"
            href={link('/org/employees')}
            subtitle={`${d.employees.length} employees · ${d.byDept.length} departments`}>
            <Donut data={d.byDept} />
          </ChartCard>
          <ChartCard
            title="Headcount by location"
            // The web opens Infrastructure here, for roles that can open Master Data.
            href={opens('/org/masters') ? link('/org/infrastructure') : null}
            subtitle="Active employment records per branch">
            <BarList data={d.byBranch} />
          </ChartCard>
          <ChartCard title="Workforce status" href={link('/org/employees')} subtitle="Active · on leave · serving notice">
            <Donut data={d.byStatus} />
          </ChartCard>
        </>
      ) : null}

      <ChartCard
        title="Daily attendance"
        href={link('/org/attendance')}
        subtitle={`Register + self-service punches · ${periodLabel(ATTENDANCE_MONTH)} (last 12 working days)`}>
        <StackedBarList
          data={d.attendanceTrend.map((x) => ({
            name: `${x.day} · Leave ${x.Leave} · Absent ${x.Absent}`,
            Present: x.Present,
            Away: x.Leave + x.Absent,
          }))}
          keys={[
            { key: 'Present', label: 'Present' },
            { key: 'Away', label: 'Leave + Absent' },
          ]}
        />
      </ChartCard>

      {seesPayroll ? (
        <ChartCard
          title="Payroll cost trend"
          href={link('/org/finance')}
          subtitle="Processed runs — earned gross, deductions, net and employer cost">
          {d.payrollTrend.length ? (
            [
              ['Gross', 'Earned gross'],
              ['Net', 'Net pay'],
              ['Employer cost', 'Employer cost'],
            ].map(([key, label]) => (
              <View key={key} style={{ gap: 8 }}>
                <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>{label}</Text>
                <BarList
                  data={d.payrollTrend.map((r, i) => ({ name: trendNames[i], value: r[key] }))}
                  format={inrShort}
                />
              </View>
            ))
          ) : (
            <Muted>No processed payroll yet.</Muted>
          )}
        </ChartCard>
      ) : null}

      {seesPayroll ? (
        <ChartCard
          title="Statutory remittance mix"
          href={link('/org/compliance')}
          subtitle={d.latestPeriod ? `${d.latestPeriod} · total ${inrShort(total(d.statutoryMix))}` : '—'}>
          {d.statutoryMix.length ? (
            <Donut data={d.statutoryMix} format={inrShort} />
          ) : (
            <Muted>No processed payroll yet.</Muted>
          )}
        </ChartCard>
      ) : null}

      <ChartCard title="Leave requests by type" href={link('/org/leave')} subtitle="Days requested this year, by decision">
        <StackedBarList
          data={d.leaveByType.map((x) => ({
            name: `${x.name} · Pending ${x.Pending} · Rejected ${x.Rejected}`,
            Approved: x.Approved,
            Other: x.Pending + x.Rejected,
          }))}
          keys={[
            { key: 'Approved', label: 'Approved' },
            { key: 'Other', label: 'Pending + Rejected' },
          ]}
        />
      </ChartCard>

      {seesHiring ? (
        <ChartCard
          title="Hiring funnel"
          href={link('/org/recruitment')}
          subtitle={`${d.candidateCount} candidates in pipeline`}>
          <BarList data={d.hiringFunnel} />
        </ChartCard>
      ) : null}

      {seesExits ? (
        <ChartCard title="Exit pipeline" href={link('/org/exits')} subtitle={`${d.exitCount} exit cases`}>
          <BarList data={d.exitPipeline} />
        </ChartCard>
      ) : null}

      {seesAssets ? (
        <ChartCard title="Asset register" href={link('/org/assets')} subtitle="By lifecycle status">
          <Donut data={d.assetMix} />
        </ChartCard>
      ) : null}

      <ChartCard title="Support desk" href={link('/helpdesk')} subtitle="Tickets by status">
        <Donut data={d.ticketMix} />
      </ChartCard>
    </>
  );
}
