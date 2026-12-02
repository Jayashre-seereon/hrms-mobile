import { Redirect } from 'expo-router';
import AdminDashboard from '@/features/dashboard/AdminDashboard';
import { useAccess } from '@/lib/access';
/** Admin dashboard. For admins it is the home screen itself. */
export default function AdminDashboardScreen() {
  const { isOrgUser } = useAccess();
  return isOrgUser ? <Redirect href="/" /> : <AdminDashboard />;
}
