import { CloudUpload, Search, Download } from 'lucide-react';
import styles from './HowItWorks.module.css';

export default function HowItWorks() {
  return (
    <section id="how-it-works" className={`section-light ${styles.howItWorks}`}>
      <div className="container">
        <div className="section-header text-center">
          <div className="section-subtitle">How It Works</div>
          <h2 className="section-title">3 Simple Steps to Better Ad Performance</h2>
        </div>
        
        <div className={styles.steps}>
          <div className={styles.stepConnector}></div>
          
          <div className={styles.step}>
            <div className={styles.iconWrapper}>
              <CloudUpload size={40} className={styles.icon} />
              <div className={styles.stepNumber}>1</div>
            </div>
            <h3 className={styles.stepTitle}>Upload Report</h3>
            <p className={styles.stepDesc}>
              Upload your Amazon Bulk Operations file (.xlsx) and we'll read every sheet automatically.
            </p>
          </div>
          
          <div className={styles.step}>
            <div className={styles.iconWrapper}>
              <Search size={40} className={styles.icon} />
              <div className={styles.stepNumber}>2</div>
            </div>
            <h3 className={styles.stepTitle}>Review Insights</h3>
            <p className={styles.stepDesc}>
              Our engine analyzes every search term and surfaces wasted spend, profitable keywords, and missed ASINs.
            </p>
          </div>
          
          <div className={styles.step}>
            <div className={styles.iconWrapper}>
              <Download size={40} className={styles.icon} />
              <div className={styles.stepNumber}>3</div>
            </div>
            <h3 className={styles.stepTitle}>Download Action Pack</h3>
            <p className={styles.stepDesc}>
              Get a prioritized action plan with clear recommendations and downloadable CSVs. Implement with confidence.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
