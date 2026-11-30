import { useRouter } from 'expo-router';
import { useAccess } from '@/lib/access';
import { Button, Card, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { canOpen, ROLE_SUMMARY, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { Txt } from './parts';

/** The web employee portal's guard: the company module, then the role's right to open the web path. */
export function Gate({ path, module, title, children }) {
  const router = useRouter();
  const me = useCurrentUser();
  const { hasModule } = useAccess();
  const moduleOk = hasModule(module);
  if (moduleOk && canOpen(me.role, path)) return children;
  return (
    <Page>
      <Header title={title} />
      <Card>
        <Txt bold>{moduleOk ? 'Access restricted' : 'Module not available'}</Txt>
        <Muted>
          {moduleOk
            ? `Your ${me.role} role does not include this screen.`
            : 'This module is not available for your company.'}
        </Muted>
        {moduleOk && ROLE_SUMMARY[me.role] ? <Muted>Access scope: {ROLE_SUMMARY[me.role].scope}</Muted> : null}
        <Button title="Go to my dashboard" onPress={() => router.replace('/my-dashboard')} />
      </Card>
    </Page>
  );
}

/** Shown on a detail screen whose record is gone or not visible to this person. */
export function NotFound({ title, children = 'This record is not available.' }) {
  const router = useRouter();
  return (
    <Page>
      <Header title={title} />
      <Card>
        <Muted>{children}</Muted>
        <Button title="Back" variant="outline" onPress={() => router.back()} />
      </Card>
    </Page>
  );
}
