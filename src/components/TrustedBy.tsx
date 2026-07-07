import styles from './TrustedBy.module.css';

export default function TrustedBy() {
  return (
    <section className={styles.trustedBy}>
      <div className={`container ${styles.trustedContainer}`}>
        <div className={styles.label}>
          TRUSTED BY TOP<br />AMAZON BRANDS
        </div>
        
        <div className={styles.logos}>
          {/* Using text logos with distinct fonts/styles as a placeholder for actual SVGs */}
          <div className={styles.logo}>
            <span className={styles.logoP}>P</span> Pipishell
          </div>
          <div className={styles.logoN}>NATURE SUPPLIES</div>
          <div className={styles.logoM}>MAVEN LANE</div>
          <div className={styles.logoH}>
            <span className={styles.logoIcon}>^</span> HEIGHTEN
          </div>
          <div className={styles.logoR}>RUGGED</div>
          <div className={styles.logoT}>TRUE ACRE FOODS</div>
        </div>
        
        <div className={styles.stats}>
          <div className={styles.statNumber}>10,000+ <span className={styles.statUnit}>Hours saved</span></div>
          <div className={styles.statDesc}>by Amazon advertisers every week</div>
        </div>
      </div>
    </section>
  );
}
