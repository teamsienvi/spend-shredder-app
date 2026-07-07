'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { FileText, CheckCircle2, Clock, DollarSign, ArrowUp, Minus, Loader2 } from 'lucide-react';
import styles from './AllReportsKPIs.module.css';

export default function AllReportsKPIs() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    processing: 0,
    waste: 0
  });

  useEffect(() => {
    async function fetchKpiStats() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }

        const { data } = await supabase
          .from('shred_reports')
          .select('status, original_files')
          .eq('profile_id', user.id);

        if (data) {
          const total = data.length;
          let completed = 0;
          let processing = 0;
          let waste = 0;

          data.forEach(r => {
            if (r.status === 'Processing') {
              processing++;
            } else {
              completed++;
            }
            
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const wastedSpend = Number((r.original_files as any)?.wastedSpend) || 0;
            waste += wastedSpend;
          });

          setStats({ total, completed, processing, waste });
        }
      } catch (err) {
        console.error("Failed to load KPI statistics:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchKpiStats();
  }, []);

  const kpis = [
    {
      title: "TOTAL REPORTS",
      value: loading ? "..." : stats.total.toString(),
      trend: "0%",
      trendUp: null,
      icon: <FileText size={20} />,
      iconClass: styles.iconOrange
    },
    {
      title: "COMPLETED",
      value: loading ? "..." : stats.completed.toString(),
      trend: "0%",
      trendUp: null,
      icon: <CheckCircle2 size={20} />,
      iconClass: styles.iconGreen
    },
    {
      title: "IN PROGRESS",
      value: loading ? "..." : stats.processing.toString(),
      trend: "0%",
      trendUp: null,
      icon: <Clock size={20} />,
      iconClass: styles.iconBlue
    },
    {
      title: "WASTE FOUND",
      value: loading ? "..." : `$${stats.waste.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      trend: "0%",
      trendUp: null,
      icon: <DollarSign size={20} />,
      iconClass: styles.iconRed
    }
  ];

  return (
    <div className={styles.grid}>
      {kpis.map((kpi, index) => (
        <div key={index} className={styles.card}>
          <div className={`${styles.iconWrapper} ${kpi.iconClass}`}>
            {kpi.icon}
          </div>
          <div>
            <div className={styles.title}>{kpi.title}</div>
            <div className={styles.value}>
              {loading && kpi.value === "..." ? (
                <Loader2 size={18} className="animate-spin" style={{ color: 'var(--color-text-secondary)', margin: '4px 0' }} />
              ) : (
                kpi.value
              )}
            </div>
            <div className={styles.trendContainer}>
              {kpi.trendUp === true && <ArrowUp size={12} className={styles.trendUp} />}
              {kpi.trendUp === false && <ArrowUp size={12} className={styles.trendDown} style={{ transform: 'rotate(180deg)' }} />}
              {kpi.trendUp === null && <Minus size={12} className={styles.trendNeutral} />}
              
              <span className={styles.trendText}>
                <span className={kpi.trendUp === true ? styles.trendUpText : (kpi.trendUp === false ? styles.trendDownText : styles.trendNeutralText)}>
                  {kpi.trend}
                </span> vs prior 7 days
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
