import { requireRole } from "../../../lib/auth/permissions";
import { AdminPageHeading } from "../../../components/admin/AdminShell";
import AdminNotifications from "../../../components/admin/AdminNotifications";

export default async function AdminNotificationsPage() {
  await requireRole("ADMIN");
  return (
    <>
      <AdminPageHeading title="Notifications" description="Recent order alerts and updates for your store." />
      <AdminNotifications />
    </>
  );
}