import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { getMyReferralDetail } from '@/api/referrals';
import { errorMessage } from '@/lib/api';
import { Card, ErrorText, Loading, Muted, Row } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const when = (v) => (v ? new Date(v).toLocaleString() : '');
const plain = (v) => typeof v === 'string' || typeof v === 'number';
/** One of my referrals (web MyReferralsView detail): GET /me/referrals/{id}. */
export default function ReferralDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const q = useQuery({
    queryKey: ['referrals', 'mine', id],
    queryFn: () => getMyReferralDetail(String(id)),
    enabled: !!id,
  });
  const r = q.data ?? {};
  const history = r.history ?? [];
  const interviews = r.interview_details ?? [];
  const bonus = r.bonus_eligible ? `₹${Number(r.bonus_amount ?? 0).toLocaleString('en-IN')}` : 'Not eligible';
  return (
    <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <Header title={r.code ? String(r.code) : 'Referral'} />
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorText>{errorMessage(q.error, 'Could not load the referral.')}</ErrorText> : null}
      {q.data ? (
        <>
          <Card style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', flexShrink: 1 }}>{r.candidate_name}</Text>
              <Badge label={r.status} />
            </View>
            <Row label="Job" value={r.job_title} />
            <Row label="Pipeline stage" value={r.ats_stage} />
            <Row label="Interview" value={when(r.interview_date)} />
            <Row label="Email" value={r.email} />
            <Row label="Phone" value={r.phone} />
            <Row label="Relationship" value={r.relationship} />
            <Row label="Experience" value={r.experience_years != null ? `${Number(r.experience_years)} yrs` : ''} />
            <Row label="Skills" value={r.skills} />
            <Row label="CV" value={r.cv_file_name} />
            <Row label="Referred on" value={fmtDate(r.created_on)} />
            <Row label="Bonus" value={bonus} />
            {r.bonus_paid_on ? <Row label="Bonus paid on" value={fmtDate(r.bonus_paid_on)} /> : null}
            {r.note ? <Muted>{r.note}</Muted> : null}
          </Card>
          {interviews.length ? (
            <Card>
              <Text style={{ color: c.text, fontWeight: '600' }}>Interviews</Text>
              {interviews.map((x, i) => (
                <Muted key={i}>
                  {Object.entries(x ?? {})
                    .filter(([k, v]) => plain(v) && !/(^|_)id$/i.test(k))
                    .map(([, v]) => v)
                    .join(' · ')}
                </Muted>
              ))}
            </Card>
          ) : null}
          <Card>
            <Text style={{ color: c.text, fontWeight: '600' }}>History</Text>
            {history.length ? null : <Muted>No updates yet.</Muted>}
            {history.map((h) => (
              <View key={h.id}>
                <Text style={{ color: c.text }}>{h.action}</Text>
                <Muted>{[h.action_by, when(h.action_at)].filter(Boolean).join(' · ')}</Muted>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Page>
  );
}
