import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { getMaster, MASTERS, masterModules } from '@/features/masters/registry';
import { useMastersAccess } from '@/features/masters-web/access';
import { MASTER_SECTIONS } from '@/features/masters-web/sections';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Field, Muted } from '@/ui/components';
import { Header, MenuRow, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const LISTED = new Set(MASTER_SECTIONS.flatMap((g) => g.items.flatMap((i) => i.links.map((l) => l.master))));

/** Master data menu: the web Masters screen's groups and order. */
export default function MastersMenu() {
  const c = useColors();
  const router = useRouter();
  const { hasModule } = useAccess();
  const { user, allowed } = useMastersAccess();
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();

  const moduleOn = (m) => {
    const mods = masterModules(m);
    return !mods || hasModule(...mods);
  };
  const masterRow = (m, label, icon, href) => ({
    key: m.key,
    label,
    icon,
    hint: m.readOnly ? 'View only' : undefined,
    href: href ?? m.href ?? `/admin/masters/${m.key}`,
  });
  // Server masters keep their module gate; the other screens follow the web menu's role gate.
  const rowOf = (item, link) => {
    const single = item.links.length === 1;
    if (link.master) {
      const m = getMaster(link.master);
      return m && moduleOn(m) ? masterRow(m, single ? item.label : m.title, item.icon, link.href) : null;
    }
    if (!allowed(item) || (link.module && !hasModule(link.module))) return null;
    return { key: link.href, label: link.label ?? item.label, icon: item.icon, href: link.href };
  };

  const groups = MASTER_SECTIONS.map(({ group, items }) => ({
    group,
    items: items
      .filter((i) => !term || `${group} ${i.label}`.toLowerCase().includes(term))
      .map((i) => ({ ...i, rows: i.links.map((l) => rowOf(i, l)).filter(Boolean) }))
      .filter((i) => i.rows.length),
  }));
  // Mobile masters the web menu does not list stay reachable below the web groups.
  const more = MASTERS.filter(
    (m) => !LISTED.has(m.key) && moduleOn(m) && (!term || `${m.group} ${m.title}`.toLowerCase().includes(term)),
  ).map((m) => masterRow(m, m.title, 'layers-outline'));
  if (more.length) groups.push({ group: 'More masters', items: [{ key: 'more', links: [], rows: more }] });
  const shown = groups.filter((g) => g.items.length);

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
