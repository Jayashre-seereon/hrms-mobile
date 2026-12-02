import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useScope } from '@/lib/access';
import { useSession } from '@/store/session';
import { useColors } from './theme';

/** "Working in: <company> · Exit company" while a Super Admin is inside a company (web CompanyBanner). */
export function CompanyBanner({ rounded = false }) {
  const c = useColors();
  const router = useRouter();
  const { isSuperAdmin, companyId, companyName } = useScope();
  const clearCompany = useSession((s) => s.clearCompany);
  if (!isSuperAdmin || !companyId) return null;
  const exit = async () => {
    // Back to the organisation dashboard first: company screens answer "Select a company" without one.
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/');
    await clearCompany();
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 8,
        backgroundColor: c.goldSoft,
        borderColor: c.gold,
        borderBottomWidth: 1,
        ...(rounded ? { borderWidth: 1, borderRadius: 12 } : {}),
      }}>
      <Ionicons name="business-outline" size={16} color={c.goldText} />
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 13, flex: 1 }}>
        Working in: <Text style={{ fontWeight: '800' }}>{companyName || 'this company'}</Text>
      </Text>
      <Pressable
        onPress={exit}
        hitSlop={8}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
        accessibilityRole="button">
        <Ionicons name="log-out-outline" size={15} color={c.goldText} />
        <Text style={{ color: c.goldText, fontSize: 12.5, fontWeight: '700' }}>Exit company</Text>
      </Pressable>
    </View>
  );
}
