import { Settings, BrainCircuit, FileSpreadsheet } from 'lucide-react';
import styles from './Features.module.css';

export default function Features() {
  return (
    <section className={`section-light ${styles.featuresSection}`}>
      <div className="container">
        <div className="section-header text-center">
          <div className="section-subtitle">Built For Amazon Advertisers</div>
          <h2 className="section-title">Powerful Features. Real Impact.</h2>
        </div>
        
        <div className={styles.grid}>
          <div className={styles.card}>
            <div className={styles.iconWrapper}>
              <Settings size={28} className={styles.icon} />
            </div>
            <h3 className={styles.title}>Deterministic Engine</h3>
            <p className={styles.desc}>
              Rule-based accuracy you can trust. No black boxes—just transparent logic and reliable results.
            </p>
          </div>
          
          <div className={styles.card}>
            <div className={styles.iconWrapper}>
              <BrainCircuit size={28} className={styles.icon} />
            </div>
            <h3 className={styles.title}>Ad Shredder™ AI Insights</h3>
            <p className={styles.desc}>
              AI-powered analysis to uncover hidden patterns and high-impact opportunities humans miss.
            </p>
          </div>
          
          <div className={styles.card}>
            <div className={styles.iconWrapper}>
              <FileSpreadsheet size={28} className={styles.icon} />
            </div>
            <h3 className={styles.title}>Downloadable CSVs</h3>
            <p className={styles.desc}>
              Actionable CSVs for Negatives, Bid Changes, and ASIN Opportunities. Plug in and execute.
            </p>
          </div>
          
          <div className={styles.card}>
            <div className={styles.iconWrapper}>
              <div className={styles.amazonIcon}>a</div>
            </div>
            <h3 className={styles.title}>Amazon-First Workflow</h3>
            <p className={styles.desc}>
              Built specifically for Amazon Ads with advertiser workflows in mind—not a generic tool.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
