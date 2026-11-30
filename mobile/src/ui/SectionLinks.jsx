import { useRouter } from 'expo-router';
import { useAccess } from '@/lib/access';
import { Card } from './components';
import { MenuRow } from './kit';

/**
 * For a Super Admin the sidebar lists only what the web sidebar lists; the sections the web shows as tabs inside a
 * page are linked here instead. Other roles keep them in their menu, so this renders nothing for them.
 * `links`: [{ icon, label, href, module? }]
 */
export function SectionLinks({ links }) {
  const router = useRouter();
  const { isSuperAdmin, isOrgMode, hasModule } = useAccess();
  if (!isSuperAdmin || isOrgMode) return null;
  const shown = links.filter((l) => !l.module || hasModule(l.module));
  if (!shown.length) return null;
  return (
    <Card style={{ paddingVertical: 0, gap: 0 }}>
      {shown.map((l) => (
        <MenuRow key={l.href} icon={l.icon} label={l.label} onPress={() => router.push(l.href)} />
      ))}
    </Card>
  );
}
