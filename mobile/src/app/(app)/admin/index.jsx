import { Redirect } from 'expo-router';
import AdminDashboard from '@/features/dashboard/AdminDashboard';
import { useAccess } from '@/lib/access';
/** Admin dashboard. For a Super Admin it is the home screen itself. */
export default function AdminDashboardScreen() {
  const { isSuperAdmin } = useAccess();
  return isSuperAdmin ? <Redirect href="/" /> : <AdminDashboard />;
}
