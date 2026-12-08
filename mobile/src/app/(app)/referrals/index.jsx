import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { getMyReferrals, getOpenPosts } from '@/api/referrals';
import { ChipRow } from '@/ui/ChipRow';
import { Button, Card, Field, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { useColors } from '@/ui/theme';
function Stat({ label, value }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{value ?? 0}</Text>
      <Muted style={{ fontSize: 12, textAlign: 'center' }}>{label}</Muted>
    </View>
  );
}
const TABS = [
  { value: 'all', label: 'All Referrals' },
  { value: 'Submitted', label: 'Submitted' },
  { value: 'Screening', label: 'Screening' },
  { value: 'Interviewing', label: 'Interviewing' },
  { value: 'Hired', label: 'Hired' },
  { value: 'Bonus paid', label: 'Bonus Paid' },
];

/** "Open Positions You Can Refer For": tapping one opens the form with that job chosen. */
function OpenPositions({ onPick }) {
  const c = useColors();
  const jobs = useQuery({ queryKey: ['referrals', 'open-posts'], queryFn: getOpenPosts });
  const list = jobs.data ?? [];
  return (
    <Card>
      <Text style={{ color: c.text, fontWeight: '700' }}>Open Positions You Can Refer For</Text>
      <Muted style={{ fontSize: 12 }}>{list.length} Active Openings</Muted>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {list.map((j) => (
          <Pressable
            key={String(j.id)}
            onPress={() => onPick(String(j.id))}
            style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>{j.title || j.jobTitle || j.job_title}</Text>
            <Muted style={{ fontSize: 11 }}>{j.location || j.location_name || 'On-site'}</Muted>
          </Pressable>
        ))}
      </ScrollView>
    </Card>
  );
}

export default function ReferralsScreen() {
  const c = useColors();
  const router = useRouter();
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: ['referrals', 'mine'], queryFn: () => getMyReferrals() });
  const items = query.data?.items ?? [];
  const filtered = items.filter(
    (r) =>
      (status === 'all' || r.status?.toLowerCase() === status.toLowerCase()) &&
      (!search ||
        [r.candidate || r.candidate_name, r.email, r.jobTitle || r.job_title, r.skills, r.id || r.code]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(search.toLowerCase()))),
  );
  const list = { ...query, data: query.data ? filtered : undefined };
  const stats = query.data?.stats ?? {
    referralsMade: items.length,
    inPipeline: items.filter((r) => ['Submitted', 'Screening', 'Interviewing'].includes(r.status)).length,
    hired: items.filter((r) => r.status === 'Hired' || r.status === 'Bonus paid').length,
    totalBonusReceived: items
      .filter((r) => r.status === 'Bonus paid')
      .reduce((s, r) => s + (Number(r.bonusAmount ?? r.bonus_amount) || 0), 0),
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Refer a Candidate" />
      <QueryList
        query={list}
        keyOf={(r, i) => String(r.id ?? r.code ?? i)}
        empty={
          search
            ? 'No referrals found. Try adjusting your search criteria.'
            : 'No referrals found. Tap + (Refer a Candidate) to refer your first peer.'
        }
        header={
          <View style={{ gap: 12 }}>
            <Card>
              <Muted style={{ fontSize: 12, fontWeight: '700' }}>Employee Talent Network</Muted>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>Refer a Candidate & Earn Rewards</Text>
              <Muted style={{ fontSize: 13 }}>
                Help us grow by referring exceptional talent from your network. Track live ATS interview stages in
                real-time. Referral bonuses are disbursed with payroll following the 90-day retention milestone.
              </Muted>
              <Button title="Refer a Candidate" onPress={() => router.push('/referrals/new')} />
            </Card>
            <Card style={{ flexDirection: 'row' }}>
              <Stat label="Referrals Made" value={stats.referralsMade} />
              <Stat label="In Recruitment Pipeline" value={stats.inPipeline} />
              <Stat label="Hired Candidates" value={stats.hired} />
              <Stat
                label="Total Bonus Earned"
                value={`₹${Number(stats.totalBonusReceived || 0).toLocaleString('en-IN')}`}
              />
            </Card>
            <OpenPositions onPick={(jobId) => router.push({ pathname: '/referrals/new', params: { jobId } })} />
            <ChipRow value={status} onChange={setStatus} options={TABS} />
            <Field
              label="Search"
              value={search}
              onChangeText={setSearch}
              placeholder="Search candidate, job, skills…"
              autoCapitalize="none"
            />
          </View>
        }
        renderItem={(r) => {
          // Web handleOpenDetail opens a referral by `id || code`.
          const refId = r.id || r.code;
          return (
            <ItemCard
              onPress={refId ? () => router.push(`/referrals/${encodeURIComponent(String(refId))}`) : undefined}
              title={r.candidate || r.candidate_name || r.candidateName || 'Candidate'}
              badge={<Badge label={r.status} />}
              lines={[
                r.jobTitle || r.job_title,
                // Web list row: the job id under the job title.
                r.jobId || r.job_id,
                r.email,
                [
                  r.relationship,
                  (r.experienceYears ?? r.experience_years) != null && `${r.experienceYears ?? r.experience_years} yrs`,
                ]
                  .filter(Boolean)
                  .join(' · '),
                (r.createdOn || r.created_on) && `Referred ${fmtDate(r.createdOn || r.created_on)}`,
                `Stage: ${r.ats_stage || 'Applied'}`,
                r.interview_date
                  ? `Interview: ${String(r.interview_date).slice(0, 10)}`
                  : 'No interview scheduled',
                r.bonusEligible !== false && r.bonus_eligible !== false
                  ? `Bonus ₹${Number(r.bonusAmount || r.bonus_amount || 25000).toLocaleString('en-IN')} ${r.status === 'Bonus paid' ? 'Paid' : 'Eligible'}`
                  : 'Bonus: Not eligible',
              ]}
            />
          );
        }}
      />
      <Fab onPress={() => router.push('/referrals/new')} />
    </View>
  );
}
