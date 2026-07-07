import { Zap, Target, ArrowRight } from 'lucide-react';
import styles from './AuditSection.module.css';

export default function AuditSection() {
  return (
    <section className={`section-light ${styles.auditSection}`}>
      <div className="container">
        <div className="section-header text-center">
          <div className="section-subtitle">EXPERT SERVICE, MAXIMUM IMPACT</div>
          <h2 className="section-title">Amazon Ad Waste Shredder Audit</h2>
          <p className={styles.sectionDesc}>
            One-time expert audits to uncover hidden waste and high-impact opportunities.
          </p>
        </div>
        
        <div className={styles.auditCards}>
          <div className={styles.auditCard}>
            <div className={styles.iconContainer}>
              <div className={`${styles.iconWrapper} ${styles.iconRed}`}>
                <Zap size={32} className={styles.icon} />
              </div>
              <div className={styles.cardInfo}>
                <h3 className={styles.cardTitle}>Quick Audit</h3>
                <p className={styles.cardDesc}>Fast, automated review<br/>of your ad account.</p>
              </div>
            </div>
            
            <div className={styles.priceContainer}>
              <div className={styles.price}>
                <span className={styles.currency}>$</span>199
              </div>
              <div className={styles.period}>One-time</div>
              <button className={`btn-secondary ${styles.btn}`}>
                Learn More <ArrowRight size={16} />
              </button>
            </div>
          </div>
          
          <div className={styles.auditCard}>
            <div className={styles.iconContainer}>
              <div className={`${styles.iconWrapper} ${styles.iconOrange}`}>
                <Target size={32} className={styles.icon} />
              </div>
              <div className={styles.cardInfo}>
                <h3 className={styles.cardTitle}>Strategist Review</h3>
                <p className={styles.cardDesc}>Deep-dive audit with a senior<br/>Amazon ads strategist.</p>
              </div>
            </div>
            
            <div className={styles.priceContainer}>
              <div className={styles.price}>
                <span className={styles.currency}>$</span>599
              </div>
              <div className={styles.period}>One-time</div>
              <button className={`btn-secondary ${styles.btn}`}>
                Learn More <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
