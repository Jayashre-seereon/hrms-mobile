import AdminDashboard from '@/features/dashboard/AdminDashboard';
import OrgDashboard from '@/features/dashboard/OrgDashboard';
import SelfDashboard from '@/features/dashboard/SelfDashboard';
import { useAccess } from '@/lib/access';
/**
 * Home, as in the web: employees land on their own dashboard; admins and admin-portal users on the company
 * dashboard; a Super Admin without a company on the organisation dashboard.
 */
export default function HomeScreen() {
  const { isOrgUser, isOrgMode } = useAccess();
  if (!isOrgUser) return <SelfDashboard />;
  return isOrgMode ? <OrgDashboard /> : <AdminDashboard home />;
}
