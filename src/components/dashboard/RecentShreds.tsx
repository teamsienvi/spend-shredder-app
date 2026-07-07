'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FileText, ArrowRight, MoreVertical, Loader2, Upload } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './RecentShreds.module.css';

export default function RecentShreds() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [shreds, setShreds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRecent() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { setLoading(false); return; }

        const { data, error } = await supabase
          .from('shred_reports')
          .select(`
            id, start_date, end_date, status, created_at, original_files,
            client_intakes ( questionnaire_data )
          `)
          .eq('profile_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5);

        if (error) {
          console.error('Failed to fetch recent shreds:', error);
        }

        if (data) {
          const mapped = data.map(r => {
            const intake = Array.isArray(r.client_intakes) ? r.client_intakes[0] : r.client_intakes;
            const autoBrandName = r.original_files?.brandName;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const companyName = (intake as any)?.questionnaire_data?.companyName;
            const clientName = (autoBrandName && autoBrandName !== 'TEST')
              ? autoBrandName
              : (companyName && companyName !== 'TEST')
                ? companyName
                : 'Amazon PPC Portfolio';

            const dateStr = (r.start_date && r.end_date) 
              ? `${r.start_date} to ${r.end_date}` 
              : 'All Time';

            const createdDate = new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

            return {
              id: r.id,
              icon: 'amz',
              type: 'SpendShredder',
              source: clientName,
              dateRange: dateStr,
              days: 'Date Range',
              status: r.status || 'Completed',
              statusDate: createdDate,
              waste: r.original_files?.wastedSpend !== undefined 
                ? `$${Number(r.original_files.wastedSpend).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` 
                : '-',
              insights: r.original_files?.actionsCount !== undefined 
                ? `${r.original_files.actionsCount} actions` 
                : 'Optimized',
              actions: r.original_files?.actionsCount !== undefined 
                ? `${r.original_files.actionsCount}` 
                : '—',
            };
          });
          setShreds(mapped);
        }
      } catch (err) {
        console.error('Error fetching recent shreds:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchRecent();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return <span className={`${styles.badge} ${styles.badgeGreen}`}>{status}</span>;
      case 'Processing':
        return (
          <span className={`${styles.badge} ${styles.badgeBlue}`}>
            {status} <Loader2 size={12} className={styles.spin} />
          </span>
        );
      case 'Uploaded':
        return <span className={`${styles.badge} ${styles.badgePurple}`}>{status}</span>;
      default:
        return <span className={styles.badge}>{status}</span>;
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.titleWrapper}>
            <FileText size={18} className={styles.titleIcon} />
            <h2 className={styles.title}>Recent Shreds</h2>
          </div>
          <Link href="/reports" className={styles.viewAllBtn}>
            View all reports <ArrowRight size={16} />
          </Link>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>REPORT</th>
                <th>DATE RANGE</th>
                <th>STATUS</th>
                <th>KEY INSIGHTS</th>
                <th>ACTIONS</th>
                <th>WASTED SPEND</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#8a94a6' }}>
                    <Loader2 size={24} className="animate-spin" style={{ color: 'var(--color-accent-primary)', margin: '0 auto 8px auto', display: 'block' }} />
                    Loading recent reports...
                  </td>
                </tr>
              ) : shreds.length > 0 ? (
                shreds.map((shred) => (
                  <tr key={shred.id}>
                    <td>
                      <div className={styles.reportCell}>
                        <div className={styles.brandIcon}>
                          {shred.icon === 'upload' ? <Upload size={16} /> : <span>a</span>}
                        </div>
                        <div>
                          <div className={styles.primaryText}>{shred.type}</div>
                          <div className={styles.secondaryText}>{shred.source}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className={styles.primaryText}>{shred.dateRange}</div>
                      <div className={styles.secondaryText}>{shred.days}</div>
                    </td>
                    <td>
                      {getStatusBadge(shred.status)}
                      <div className={styles.secondaryText}>{shred.statusDate}</div>
                    </td>
                    <td>
                      {shred.waste !== '-' ? (
                        <>
                          <div className={styles.primaryText}>{shred.waste} wasted</div>
                          <div className={styles.secondaryText}>{shred.insights}</div>
                        </>
                      ) : (
                        <span className={styles.secondaryText}>-</span>
                      )}
                    </td>
                    <td>
                      <span className={styles.primaryText}>{shred.actions}</span>
                    </td>
                    <td>
                      <span className={shred.waste !== '-' ? styles.wasteText : styles.secondaryText}>
                        {shred.waste}
                      </span>
                    </td>
                    <td>
                      <Link href={`/reports/${shred.id}`} className={styles.moreBtn}>
                        <MoreVertical size={16} />
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#8a94a6' }}>
                    No reports processed yet. Upload your first search term report to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.footer}>
          <Link href="/reports" className={styles.viewAllBtn}>
            View all reports <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
