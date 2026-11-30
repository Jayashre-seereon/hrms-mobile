/**
 * Who may use a Master Data section — the web's rules (MastersView `allowed` + canOpen("/org/masters") +
 * the Permission Matrix screens that open that page).
 */
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { can, canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { itemOf } from './sections';

/** Screen keys that lead to the web Master Data page (rbac-store SCREEN_ROUTES). */
const MASTER_SCREENS = [
  'letters',
  'templates',
  'masters',
  'infrastructure',
  'policies',
  'job-locations',
  'recruitment-config',
];

function assignedMasters(me) {
  const modules = me?.assigned_modules ?? me?.user?.assigned_modules;
  return (Array.isArray(modules) ? modules : []).some((mod) => {
    const screens = (mod.submodules ?? []).flatMap((sub) => sub.screens ?? []);
    const manages = screens.some((s) => !s.self_service);
    // "policies" ticked as an own-data screen only opens the employee handbook.
    return screens.some((s) => MASTER_SCREENS.includes(s.key) && (manages || !s.self_service || s.key !== 'policies'));
  });
}

export function useMastersAccess() {
  const user = useCurrentUser();
  const { me, isOrgMode } = useAccess();
  const open = !isOrgMode && (canOpen(user.role, '/org/masters') || assignedMasters(me));
  const allowed = (item) =>
    open && (!item.superOnly || user.role === 'SuperAdmin') && (!item.perm || can(user.role, item.perm));
  return { user, open, isOrgMode, allowed };
}

/** Renders the screen only for people who see that section in the web menu. `section` = web menu key. */
export function MastersGate({ section, title, children }) {
  const { allowed, isOrgMode } = useMastersAccess();
  const item = itemOf(section);
  if (item && allowed(item)) return children;
  return (
    <Page>
      <Header title={title} />
      <CompanyScopeNotice />
      {isOrgMode ? null : (
        <Card>
          <Muted>Your role does not have access to this master.</Muted>
        </Card>
      )}
    </Page>
  );
}
