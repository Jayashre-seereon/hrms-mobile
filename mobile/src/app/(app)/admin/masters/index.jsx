import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useMastersAccess } from '@/features/masters-web/access';
import { useMasterGroups } from '@/features/masters-web/useMasterGroups';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Field, Muted } from '@/ui/components';
import { Header, MenuRow, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Master data menu: the web Masters screen's groups and order. */
export default function MastersMenu() {
  const c = useColors();
  const router = useRouter();
  const { user } = useMastersAccess();
  const [search, setSearch] = useState('');
  // The same masters as the side menu's Master Data heading; the others are under their own menu headings.
  const shown = useMasterGroups(search).filter((g) => g.nav === 'masters');

  return (
    <Page>
      <Header title="Master Data" />
      <CompanyScopeNotice />
      <Muted>
        Every master and configuration in the product, in one place — set these up first; every module reads from here.{' '}
        {user.role === 'SuperAdmin'
          ? 'Entity-specific masters apply to the company selected in the top bar.'
          : 'Masters apply to your company.'}
      </Muted>
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Find a master…" />
      {shown.map(({ group, items }) => (
        <Card key={group} style={{ paddingVertical: 0, gap: 0 }}>
          <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', paddingTop: 12 }}>
            {group}
          </Text>
          {items.flatMap((item) => [
            // An entry that opens several screens is captioned with its web menu label.
            item.links.length > 1 ? (
              <Muted key={`${item.key}-label`} style={{ fontSize: 12, paddingTop: 10 }}>
                {item.label}
              </Muted>
            ) : null,
            ...item.rows.map((row) => (
              <MenuRow
                key={row.key}
                icon={row.icon}
                label={row.label}
                hint={row.hint}
                onPress={() => router.push(row.href)}
              />
            )),
          ])}
        </Card>
      ))}
      {shown.length ? null : <Muted>No master matches your search.</Muted>}
    </Page>
  );
}
