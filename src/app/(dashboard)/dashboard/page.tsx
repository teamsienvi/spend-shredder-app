import DashboardHeader from '@/components/dashboard/DashboardHeader';
import DashboardKPIs from '@/components/dashboard/DashboardKPIs';
import RecentShreds from '@/components/dashboard/RecentShreds';
import DashboardRightSidebar from '@/components/dashboard/DashboardRightSidebar';
import styles from './dashboard.module.css';

export default function DashboardPage() {
  return (
    <div className={styles.dashboardContainer}>
      <DashboardHeader />
      <DashboardKPIs />
      
      <div className={styles.contentGrid}>
        <div className={styles.mainColumn}>
          <RecentShreds />
        </div>
        
        <div className={styles.sidebarColumn}>
          <DashboardRightSidebar />
        </div>
      </div>
    </div>
  );
}
