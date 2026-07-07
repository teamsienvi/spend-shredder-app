'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Sparkles, DollarSign, HelpCircle, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './DashboardRightSidebar.module.css';

export default function DashboardRightSidebar() {
  const [loading, setLoading] = useState(true);
  const [reportCount, setReportCount] = useState(0);
  const [latestReportId, setLatestReportId] = useState<string | null>(null);
  const [latestActions, setLatestActions] = useState(0);
  const [latestWaste, setLatestWaste] = useState(0);

  useEffect(() => {
    async function fetchData() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { setLoading(false); return; }

        const { data } = await supabase
          .from('shred_reports')
          .select('id, original_files')
          .eq('profile_id', user.id)
          .order('created_at', { ascending: false });

        if (data) {
          setReportCount(data.length);
          if (data.length > 0) {
            const latest = data[0];
            setLatestReportId(latest.id);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const files = latest.original_files as any;
            setLatestActions(Number(files?.actionsCount) || 0);
            setLatestWaste(Number(files?.wastedSpend) || 0);
          }
        }
      } catch (err) {
        console.error('Failed to load sidebar data:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const usagePercent = Math.min((reportCount / 50) * 100, 100);

  return (
    <div className={styles.sidebar}>
      
      {/* Top Action Card */}
      <div className={styles.card}>
        <div className={styles.header}>
          <Sparkles size={16} className={styles.sparkleIcon} />
          <span className={styles.headerTitle}>Top Action This Week</span>
        </div>
        
        <h3 className={styles.title}>
          {latestActions > 0 ? 'Apply Your Action Pack' : 'Run Your First Shred'}
        </h3>
        <p className={styles.desc}>
          {latestActions > 0
            ? `You have ${latestActions} optimization actions ready to apply from your latest report.`
            : 'Upload a search term report to uncover wasted ad spend and optimization opportunities.'}
        </p>
        
        <div className={styles.impactBox}>
          <div className={styles.impactIcon}>
            <DollarSign size={16} />
          </div>
          <div>
            <div className={styles.impactTitle}>Potential Impact</div>
            <div className={styles.impactDesc}>
              <strong>${latestWaste.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</strong> in wasted spend could be eliminated
            </div>
          </div>
        </div>
        
        {latestReportId ? (
          <Link href={`/reports/${latestReportId}`} className={styles.actionBtn} style={{ textDecoration: 'none', display: 'block', textAlign: 'center' }}>
            View Action Pack
          </Link>
        ) : (
          <Link href="/reports/new" className={styles.actionBtn} style={{ textDecoration: 'none', display: 'block', textAlign: 'center' }}>
            Start New Shred
          </Link>
        )}
      </div>

      {/* Plan Usage Card */}
      <div className={styles.card}>
        <div className={styles.usageHeader}>
          <h3 className={styles.title}>Your Plan Usage</h3>
          <span className={styles.resetText}>Resets in 14 days</span>
        </div>

        <div className={styles.usageItem}>
          <div className={styles.usageLabel}>
            <span>Reports</span>
            <span>{loading ? '...' : `${reportCount} / 50`}</span>
          </div>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: loading ? '0%' : `${usagePercent}%` }}></div>
          </div>
        </div>

        <div className={styles.usageItem}>
          <div className={styles.usageLabel}>
            <span>Ad Shredder AI insights</span>
            <span>{loading ? '...' : `${reportCount} / 25`}</span>
          </div>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: loading ? '0%' : `${Math.min((reportCount / 25) * 100, 100)}%` }}></div>
          </div>
        </div>

        <div className={styles.usageItem}>
          <div className={styles.usageLabel}>
            <span>Storage</span>
            <span>— / 10 GB</span>
          </div>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: '0%' }}></div>
          </div>
        </div>

        <Link href="/settings" className={styles.secondaryBtn} style={{ textDecoration: 'none', display: 'block', textAlign: 'center' }}>
          View billing &amp; usage
        </Link>
      </div>

      {/* Need Help Card */}
      <div className={styles.helpCard}>
        <div className={styles.helpHeader}>
          <div className={styles.helpIconWrapper}>
            <HelpCircle size={18} />
          </div>
          <div>
            <h4 className={styles.helpTitle}>Need Help?</h4>
            <p className={styles.helpDesc}>Check our Help Center or book a call with our team.</p>
          </div>
        </div>
        <button className={styles.secondaryBtn} onClick={() => window.open('mailto:tech@sienvi.com', '_blank')}>
          Contact Support
        </button>
      </div>

    </div>
  );
}
