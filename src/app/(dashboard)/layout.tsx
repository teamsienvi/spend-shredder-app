import Sidebar from '@/components/dashboard/Sidebar';
import RouteGuard from '@/components/auth/RouteGuard';
import styles from './layout.module.css';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={styles.dashboardContainer}>
      <Sidebar />
      <div className={styles.mainContent}>
        <RouteGuard>
          {children}
        </RouteGuard>
      </div>
    </div>
  );
}
