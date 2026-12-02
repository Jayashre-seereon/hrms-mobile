import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Heading } from '@/features/ops/parts';
import { Card, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { useOffers } from '@/web/features/recruitment/data/onboarding-data';
import {
  useOrgScopeFilter,
  useScopedApplicants,
  useScopedJobPosts,
} from '@/web/features/recruitment/data/recruitment-engine';

/** The four step pages of the web flow. Give a step its mobile route and its card opens it. */
const ROUTES = {
  postings: '/admin/recruitment/postings',
  candidates: '/admin/recruitment/candidates',
  interviews: null,
  offers: null,
};

function Step({ n, icon, label, text, href }) {
  const c = useColors();
  const router = useRouter();
  const card = (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: c.mutedBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Heading style={{ fontSize: 14 }}>{n}</Heading>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name={icon} size={15} color={c.primary} />
          <Heading style={{ fontSize: 14, flexShrink: 1 }}>{label}</Heading>
        </View>
        <Muted style={{ fontSize: 12 }}>{text}</Muted>
      </View>
      {href ? <Ionicons name="chevron-forward" size={18} color={c.muted} /> : null}
    </Card>
  );
  return href ? (
    <Pressable onPress={() => router.push(href)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      {card}
    </Pressable>
  ) : (
    card
  );
}

/** The flow header of web RecruitmentLayout, with the counts for the entity in scope. */
export function StepCards() {
  const postings = useScopedJobPosts().filter((p) => (p.status ?? 'Open') === 'Open');
  const applicants = useScopedApplicants();
  const inScope = useOrgScopeFilter();
  const offers = useOffers().filter((o) => inScope(o.orgId));
  const steps = [
    { key: 'postings', icon: 'briefcase-outline', label: 'Job posts', text: `${postings.length} open` },
    {
      key: 'candidates',
      icon: 'people-outline',
      label: 'Candidates applied',
      text: `${applicants.filter((c) => c.stage === 'Applied').length} awaiting shortlist`,
    },
    // Finalised candidates (fit for the job, offer not yet created) still sit on this step's "Finalised" tab.
    {
      key: 'interviews',
      icon: 'calendar-outline',
      label: 'Interview stages & assessment',
      text: `${
        applicants.filter((c) => c.stage === 'Shortlisted' || c.stage === 'Interviewing' || c.stage === 'Finalised')
          .length
      } shortlisted / interviewing / finalised`,
    },
    {
      key: 'offers',
      icon: 'document-text-outline',
      label: 'Offer → docs verified → welcome',
      text: `${offers.filter((o) => !['Joined', 'Declined', 'Expired'].includes(o.status)).length} in progress`,
    },
  ];
  return (
    <View style={{ gap: 8 }}>
      {steps.map((s, i) => (
        <Step key={s.key} n={i + 1} icon={s.icon} label={s.label} text={s.text} href={ROUTES[s.key]} />
      ))}
    </View>
  );
}
