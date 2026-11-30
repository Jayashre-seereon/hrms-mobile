import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';
import { useColors } from './theme';

/** Screens that, like their web versions, run on sample data kept on the device (src/web). */
const SAMPLE_SCREENS = [
  'alerts',
  'handbook',
  'helpdesk',
  'notices',
  'team',
  'team-reviews',
  'ytd',
  'it-statement',
  'it-declaration',
  'proof-of-investment',
  'my-appraisals',
  'my-assets',
  'my-claims',
  'my-goals',
  'my-loans',
  'my-projects',
  'my-reports',
  'my-tasks',
  'my-tours',
  'my-training',
  'admin/asset-rollup',
  'admin/claims',
  'admin/comp-off',
  'admin/configuration',
  'admin/daily-wages',
  'admin/leave-balance',
  'admin/loans',
  'admin/payslips',
  'admin/projects',
  'admin/recruitment',
  'admin/tasks',
  'admin/tours',
  'admin/work-orders',
  'admin/roles/substitutes',
  'admin/roles/temporary-access',
  'admin/masters/asset-types',
  'admin/masters/branding',
  'admin/masters/doc-master',
  'admin/masters/handbook-publishing',
  'admin/masters/leave-policy',
  'admin/masters/offer-template',
  'admin/masters/pattern-assignments',
  'admin/masters/penalty-rules',
  'admin/masters/salary-config',
  'admin/masters/state-policies',
  'admin/masters/statutory',
];

/** True for a route name such as "my-claims/[id]" or "admin/tours/index". */
export const isSampleScreen = (name) => SAMPLE_SCREENS.some((s) => name === s || name.startsWith(`${s}/`));

/** Says plainly that figures here are not the company's records, so nobody acts on them. */
export function SampleBanner() {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 7,
        backgroundColor: c.mutedBg,
        borderBottomWidth: 1,
        borderColor: c.border,
      }}>
      <Ionicons name="flask-outline" size={15} color={c.muted} />
      <Text style={{ color: c.text, fontSize: 12.5, flex: 1 }}>
        Sample data — not from your server. Changes stay on this phone.
      </Text>
    </View>
  );
}
