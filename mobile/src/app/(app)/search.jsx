import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { personName } from '@/api/admin/common';
import { getEmployees } from '@/api/admin/employees';
import { useMenuGroups } from '@/features/nav/menu';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Header, MenuRow, Page } from '@/ui/kit';

function Group({ title, children }) {
  return (
    <>
      <Muted style={{ fontWeight: '700', textTransform: 'uppercase', fontSize: 12 }}>{title}</Muted>
      <Card style={{ paddingVertical: 0, gap: 0 }}>{children}</Card>
    </>
  );
}

/** Global search (web GlobalSearch): screens this user can open, and employees of the current company. */
export default function SearchScreen() {
  const router = useRouter();
  const { hasModule, isOrgUser, isOrgMode } = useAccess();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim().toLowerCase()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const groups = useMenuGroups();
  const ready = term.length >= 2;
  const screens = ready
    ? groups
        .flatMap((g) =>
          g.items.flatMap((i) => [i, ...(i.children ?? [])].map((x) => ({ ...x, icon: x.icon ?? i.icon, group: g.label }))),
        )
        .filter((s) => `${s.label} ${s.group}`.toLowerCase().includes(term))
        .slice(0, 8)
    : [];
  const canPeople = isOrgUser && !isOrgMode && hasModule('employee');
  const people = useQuery({
    queryKey: ['search', 'employees', term],
    queryFn: () => getEmployees({ page: 1, limit: 8, search: term }),
    enabled: ready && canPeople,
  });
  const found = people.data?.items ?? [];

  return (
    <Page>
      <Header title="Search" />
      <Field
        label="Search"
        value={text}
        onChangeText={setText}
        placeholder={canPeople ? 'Screens and employees' : 'Screens'}
        autoFocus
        autoCorrect={false}
        autoCapitalize="none"
      />
      {!ready ? <Muted>Type at least 2 letters.</Muted> : null}
      {isOrgMode ? <Muted>Pick a company to search its employees.</Muted> : null}
      {screens.length ? (
        <Group title="Screens">
          {screens.map((s) => (
            <MenuRow
              key={s.id ?? s.href}
              icon={s.icon}
              label={s.label}
              hint={s.group}
              onPress={() => router.push(s.href)}
            />
          ))}
        </Group>
      ) : null}
      {people.isLoading ? <Loading /> : null}
      {people.error ? <ErrorText>{errorMessage(people.error, 'Could not search employees.')}</ErrorText> : null}
      {ready && found.length ? (
        <Group title="Employees">
          {found.map((e) => (
            <MenuRow
              key={e.id}
              icon="person-outline"
              label={personName(e) || 'Employee'}
              hint={[e.employee_code, e.designation, e.department].filter(Boolean).join(' · ')}
              onPress={() => router.push(`/admin/employees/${encodeURIComponent(String(e.id))}`)}
            />
          ))}
        </Group>
      ) : null}
      {ready && !screens.length && !found.length && !people.isLoading ? <Muted>Nothing found.</Muted> : null}
    </Page>
  );
}
