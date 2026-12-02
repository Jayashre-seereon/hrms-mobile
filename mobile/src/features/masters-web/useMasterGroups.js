import { getMaster, masterModules } from '@/features/masters/registry';
import { useAccess } from '@/lib/access';
import { useMastersAccess } from './access';
import { MASTER_SECTIONS } from './sections';

/**
 * The Master Data list (groups, entries and gates of sections.js) as rows, for the Master Data page and the side menu.
 * Each group keeps its `nav` (where the side menu shows it).
 */
export function useMasterGroups(search = '') {
  const { hasModule } = useAccess();
  const { allowed } = useMastersAccess();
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
  // Every entry follows the web menu's gate (MastersView `allowed`: a non-admin login sees only the entries whose
  // screen it may view); server masters also keep their module gate.
  const rowOf = (item, link) => {
    if (!allowed(item)) return null;
    const single = item.links.length === 1;
    if (link.master) {
      const m = getMaster(link.master);
      return m && (link.anyModule || moduleOn(m)) ? masterRow(m, single ? item.label : m.title, item.icon, link.href) : null;
    }
    if (link.module && !hasModule(link.module)) return null;
    return { key: link.href, label: link.label ?? item.label, icon: item.icon, href: link.href };
  };

  return MASTER_SECTIONS.map(({ group, nav, items }) => ({
    group,
    nav,
    items: items
      .filter((i) => !term || `${group} ${i.label}`.toLowerCase().includes(term))
      .map((i) => ({ ...i, rows: i.links.map((l) => rowOf(i, l)).filter(Boolean) }))
      .filter((i) => i.rows.length),
  })).filter((g) => g.items.length);
}
