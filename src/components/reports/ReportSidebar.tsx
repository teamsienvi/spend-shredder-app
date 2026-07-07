import { CheckCircle2, Lightbulb, ShieldCheck, Clock, ExternalLink, HelpCircle } from 'lucide-react';
import styles from './ReportSidebar.module.css';

export default function ReportSidebar() {
  const columns = [
    'Search Term',
    'Match Type',
    'Customer Search Term',
    'Impressions',
    'Clicks',
    'Spend',
    'Orders',
    'Sales'
  ];

  const recentUploads = [
    { name: 'SP Search Term Report', date: 'May 8, 2025 • 2:31 PM', status: 'Processed' },
    { name: 'SP Search Term Report', date: 'May 1, 2025 • 1:15 PM', status: 'Processed' },
    { name: 'SP Search Term Report', date: 'Apr 24, 2025 • 2:02 PM', status: 'Processed' }
  ];

  return (
    <div className={styles.sidebar}>
      
      {/* Required Columns */}
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.titleWrapper}>
            <CheckCircle2 size={18} className={styles.iconGreen} />
            <h3 className={styles.title}>Required Columns</h3>
          </div>
          <CheckCircle2 size={18} className={styles.iconGreen} />
        </div>
        <p className={styles.desc}>Your search term report must include these columns:</p>
        
        <ul className={styles.list}>
          {columns.map((col, idx) => (
            <li key={idx} className={styles.listItem}>
              <CheckCircle2 size={14} className={styles.iconGreen} /> {col}
            </li>
          ))}
        </ul>
        <a href="#" className={styles.linkText}>View full column requirements <ExternalLink size={14} /></a>
      </div>

      {/* Upload Tips */}
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.titleWrapper}>
            <Lightbulb size={18} className={styles.iconOrange} />
            <h3 className={styles.title}>Upload Tips</h3>
          </div>
        </div>
        
        <ul className={styles.bulletList}>
          <li>Use the Sponsored Products Search Term Report from Amazon Ads.</li>
          <li>Select a date range up to 30 days for best results.</li>
          <li>Remove any extra rows or summary lines.</li>
          <li>Ensure the file is saved as CSV (UTF-8).</li>
        </ul>
        <a href="#" className={styles.linkText}>Learn how to export from Amazon <ExternalLink size={14} /></a>
      </div>

      {/* Data Security */}
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.titleWrapper}>
            <ShieldCheck size={18} className={styles.iconDark} />
            <h3 className={styles.title}>Data Security</h3>
          </div>
        </div>
        <p className={styles.desc}>Your data is encrypted in transit and at rest. We never share your data with third parties.</p>
        <div className={styles.badge}>
          <ShieldCheck size={14} className={styles.iconGreen} /> SOC 2 Type II Compliant
        </div>
      </div>

      {/* Recent Uploads */}
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.titleWrapper}>
            <Clock size={18} className={styles.iconDark} />
            <h3 className={styles.title}>Recent uploads</h3>
          </div>
          <a href="#" className={styles.linkTextAction}>View all</a>
        </div>
        
        <div className={styles.recentList}>
          {recentUploads.map((upload, idx) => (
            <div key={idx} className={styles.recentItem}>
              <div>
                <div className={styles.recentTitle}>{upload.name}</div>
                <div className={styles.recentDate}>{upload.date}</div>
              </div>
              <span className={styles.statusBadge}>{upload.status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Need Help */}
      <div className={styles.helpCard}>
        <div className={styles.helpHeader}>
          <div className={styles.helpIconWrapper}>
            <HelpCircle size={18} />
          </div>
          <div>
            <h4 className={styles.helpTitle}>Need help importing from Amazon?</h4>
            <p className={styles.helpDesc}>Visit our Help Center for step-by-step guides and troubleshooting.</p>
          </div>
        </div>
        <button className={styles.secondaryBtn}>
          Visit Help Center <ExternalLink size={14} />
        </button>
      </div>

    </div>
  );
}
