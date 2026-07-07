'use client';

import { Calendar, ChevronDown, Plus } from 'lucide-react';
import Link from 'next/link';
import TopNav from '@/components/dashboard/TopNav';
import AllReportsKPIs from '@/components/reports/AllReportsKPIs';
import AllReportsTable from '@/components/reports/AllReportsTable';
import AllReportsSidebar from '@/components/reports/AllReportsSidebar';
import styles from './page.module.css';

function getCurrentWeekRange(): string {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  const startStr = weekStart.toLocaleDateString('en-US', opts);
  const endStr = weekEnd.toLocaleDateString('en-US', { ...opts, year: 'numeric' });
  return `${startStr} - ${endStr}`;
}

export default function AllReportsPage() {
  const breadcrumbs = [
    { label: 'Reports', href: '/reports' },
    { label: 'All Reports' }
  ];

  return (
    <div className={styles.container}>
      <TopNav breadcrumbs={breadcrumbs} />

      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>All Reports</h1>
          <p className={styles.subtitle}>View, filter, and manage every shred run across your account.</p>
        </div>

        <div className={styles.headerActions}>
          <button className={styles.datePicker}>
            <Calendar size={16} className={styles.icon} />
            {getCurrentWeekRange()}
            <ChevronDown size={16} className={styles.icon} />
          </button>
          
          <Link href="/reports/new" className={`btn-primary ${styles.newShredBtn}`}>
            <Plus size={16} /> New Shred
          </Link>
        </div>
      </header>

      <AllReportsKPIs />

      <div className={styles.contentGrid}>
        <div className={styles.mainColumn}>
          <AllReportsTable />
        </div>

        <div className={styles.sidebarColumn}>
          <AllReportsSidebar />
        </div>
      </div>
    </div>
  );
}
