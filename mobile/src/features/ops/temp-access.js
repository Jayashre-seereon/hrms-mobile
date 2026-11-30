/** Helpers of the web TemporaryAccessTab. */
import { RBAC_MODULES, screenId } from '@/web/features/auth/data/rbac';

/** Today in IST (grants are Indian working days). */
export const istToday = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);

/** "Expire automatically": a grant whose window has passed reads as Expired. */
export const effectiveStatus = (g) => (g.status === 'Active' && g.to < istToday() ? 'Expired' : g.status);

/** "Module › Section › Screen" for a screen id. */
export function screenLabel(id) {
  let label = id;
  RBAC_MODULES.forEach((m) =>
    m.submodules.forEach((s) =>
      s.screens.forEach((sc) => {
        if (screenId(m.key, s.key, sc.key) === id) label = `${m.name} › ${s.name} › ${sc.name}`;
      }),
    ),
  );
  return label;
}
