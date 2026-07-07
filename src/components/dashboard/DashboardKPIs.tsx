'use client';

import { useState, useEffect } from 'react';
import { DollarSign, Target, Clock, BarChart2, ArrowUp, Minus, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './DashboardKPIs.module.css';

export default function DashboardKPIs() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    wastedSpend: 0,
    actionsCount: 0,
    reportCount: 0,
  });

  useEffect(() => {
    async function fetchStats() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { setLoading(false); return; }

        const { data } = await supabase
          .from('shred_reports')
          .select('original_files')
          .eq('profile_id', user.id);

        if (data) {
          let wastedSpend = 0;
          let actionsCount = 0;

          data.forEach((r) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const files = r.original_files as any;
            wastedSpend += Number(files?.wastedSpend) || 0;
            actionsCount += Number(files?.actionsCount) || 0;
          });

          setStats({
            wastedSpend,
            actionsCount,
            reportCount: data.length,
          });
        }
      } catch (err) {
        console.error('Failed to load dashboard KPIs:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  const timeSaved = stats.reportCount * 2; // ~2 hrs manual work per report

  const kpis = [
    {
      title: "WASTED SPEND FOUND",
      value: loading ? '...' : `$${stats.wastedSpend.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, 
      icon: <DollarSign size={24} />,
      iconClass: styles.iconRed
    },
    {
      title: "ACTIONS IDENTIFIED",
      value: loading ? '...' : stats.actionsCount.toLocaleString(), 
      icon: <Target size={24} />,
      iconClass: styles.iconOrange
    },
    {
      title: "TIME SAVED",
      value: loading ? '...' : `${timeSaved} hrs`,
      icon: <Clock size={24} />,
      iconClass: styles.iconGreen
    },
    {
      title: "REPORTS PROCESSED",
      value: loading ? '...' : stats.reportCount.toLocaleString(),
      icon: <BarChart2 size={24} />,
      iconClass: styles.iconPurple
    }
  ];

  return (
    <div className={styles.grid}>
      {kpis.map((kpi, index) => (
        <div key={index} className={styles.card}>
          <div className={`${styles.iconWrapper} ${kpi.iconClass}`}>
            {kpi.icon}
          </div>
          <div className={styles.content}>
            <div className={styles.title}>{kpi.title}</div>
            <div className={styles.value}>
              {loading ? (
                <Loader2 size={18} className="animate-spin" style={{ color: 'var(--color-text-secondary)', margin: '4px 0' }} />
              ) : (
                kpi.value
              )}
            </div>
            <div className={styles.trend}>
              <Minus size={14} className={styles.trendIcon} style={{ color: '#94a3b8' }} />
              <span className={styles.trendValue} style={{ color: '#94a3b8' }}>—</span> all time
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
