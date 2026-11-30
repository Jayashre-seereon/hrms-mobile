import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { listRoles } from '@/api/admin/roles';
import { useOrgPage } from '@/features/ops/access';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card } from '@/ui/components';
import { SectionLinks } from '@/ui/SectionLinks';
import { Badge, Fab, Header, ItemCard, MenuRow, QueryList } from '@/ui/kit';
/** Roles & permissions hub (web RolesHubWorkspace). Only Super / Company Admins may change roles (backend rule). */
export default function RolesScreen() {
  const router = useRouter();
  const { isAdmin, isOrgMode } = useAccess();
  const canManage = isAdmin && !isOrgMode;
  // Web tabs "Temporary Access" and "Substitute Management".
  const rolesPage = useOrgPage('/org/roles');
  const q = useQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles });
  return (
    <View style={{ flex: 1 }}>
      <Header title="Roles & permissions" />
      <QueryList
        query={q}
        empty="No roles found."
        header={
          <View style={{ gap: 12 }}>
            <CompanyScopeNotice />
            <SectionLinks
              links={[{ icon: 'swap-horizontal-outline', label: 'Role delegation', href: '/admin/delegations' }]}
            />
            <Card style={{ gap: 0, paddingVertical: 0 }}>
              <MenuRow
                icon="grid-outline"
                label="Permission matrix"
                hint="Compare roles screen by screen"
                onPress={() => router.push('/admin/roles/matrix')}
              />
              <MenuRow
                icon="people-outline"
                label="User assignment"
                hint="Who holds which role"
                onPress={() => router.push('/admin/roles/assignments')}
              />
              {canManage ? (
                <MenuRow
                  icon="git-branch-outline"
                  label="Branch access"
                  hint="A user's roles in each branch"
                  onPress={() => router.push('/admin/roles/branch-access')}
                />
              ) : null}
              {rolesPage.allowed ? (
                <>
                  <MenuRow
                    icon="key-outline"
                    label="Temporary Access"
                    hint="Time-boxed permissions that expire automatically"
                    onPress={() => router.push('/admin/roles/temporary-access')}
                  />
                  <MenuRow
                    icon="person-add-outline"
                    label="Substitute Management"
                    hint="Cover for a manager who is away"
                    onPress={() => router.push('/admin/roles/substitutes')}
                  />
                </>
              ) : null}
            </Card>
          </View>
        }
        renderItem={(r) => (
          <ItemCard
            title={r.name ?? r.code ?? 'Role'}
            badge={<Badge label={r.status} />}
            lines={[
              [r.code, r.built_in ? 'Built-in' : 'Custom', r.is_admin_portal ? 'Admin portal' : null]
                .filter(Boolean)
                .join(' · '),
              r.description,
              `${r.users ?? 0} users · ${r.screens ?? 0} screens`,
            ]}
            onPress={() => router.push(`/admin/roles/${encodeURIComponent(String(r.id))}`)}
          />
        )}
      />
      {canManage ? <Fab onPress={() => router.push('/admin/roles/form')} /> : null}
    </View>
  );
}
