import { Trash2, TrendingUp, Clock, Target } from 'lucide-react';
import styles from './Results.module.css';

export default function Results() {
  return (
    <section className={`section-dark ${styles.resultsSection}`}>
      <div className="container">
        <div className="section-header text-center">
          <div className="section-subtitle">PROVEN RESULTS</div>
          <h2 className="section-title">Results That Move the Needle</h2>
        </div>
        
        <div className={styles.grid}>
          <div className={styles.card}>
            <div className={`${styles.iconWrapper} ${styles.iconRed}`}>
              <Trash2 size={32} className={styles.icon} />
            </div>
            <div className={styles.content}>
              <h3 className={styles.value}>$12.8M+</h3>
              <p className={styles.label}>Rule-based spend found and eliminated</p>
            </div>
          </div>
          
          <div className={styles.card}>
            <div className={`${styles.iconWrapper} ${styles.iconGreen}`}>
              <TrendingUp size={32} className={styles.icon} />
            </div>
            <div className={styles.content}>
              <h3 className={styles.value}>$34.5M+</h3>
              <p className={styles.label}>Profit from profitable keywords and scaling opportunities</p>
            </div>
          </div>
          
          <div className={styles.card}>
            <div className={`${styles.iconWrapper} ${styles.iconOrange}`}>
              <Clock size={32} className={styles.icon} />
            </div>
            <div className={styles.content}>
              <h3 className={styles.value}>10,000+</h3>
              <p className={styles.label}>Hours saved by advertisers every week</p>
            </div>
          </div>
          
          <div className={styles.card}>
            <div className={`${styles.iconWrapper} ${styles.iconBlue}`}>
              <Target size={32} className={styles.icon} />
            </div>
            <div className={styles.content}>
              <h3 className={styles.value}>156K+</h3>
              <p className={styles.label}>High-potential ASIN opportunities discovered</p>
            </div>
          </div>
        </div>
        
        <div className={styles.footer}>
          Results aggregated from SpendShredder customers since 2023.
        </div>
      </div>
    </section>
  );
}
