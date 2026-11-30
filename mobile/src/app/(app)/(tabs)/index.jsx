import AdminDashboard from '@/features/dashboard/AdminDashboard';
import OrgDashboard from '@/features/dashboard/OrgDashboard';
import SelfDashboard from '@/features/dashboard/SelfDashboard';
import { useAccess } from '@/lib/access';
/** Home. A Super Admin lands where the web does: the organisation dashboard, or the open company's dashboard. */
export default function HomeScreen() {
  const { isSuperAdmin, isOrgMode } = useAccess();
  if (!isSuperAdmin) return <SelfDashboard />;
  return isOrgMode ? <OrgDashboard /> : <AdminDashboard home />;
}
