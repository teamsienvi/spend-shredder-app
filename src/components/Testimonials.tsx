import { Quote } from 'lucide-react';
import styles from './Testimonials.module.css';

export default function Testimonials() {
  return (
    <section className={`section-light ${styles.testimonialsSection}`}>
      <div className="container">
        <div className="section-header text-center">
          <div className="section-subtitle">LOVED BY AMAZON ADVERTISERS</div>
          <h2 className="section-title">Don&apos;t Take Our Word For It</h2>
        </div>
        
        <div className={styles.grid}>
          <div className={styles.card}>
            <Quote size={24} className={styles.quoteIcon} />
            <p className={styles.quoteText}>
              &quot;SpendShredder found $4,200 in wasted spend in our first report. The action pack was <strong className="text-accent">incredibly easy to implement.</strong>&quot;
            </p>
            <div className={styles.author}>
              <div className={styles.avatar}>JC</div>
              <div>
                <div className={styles.name}>Justin C.</div>
                <div className={styles.role}>Co-Founder, Pipishell</div>
              </div>
            </div>
          </div>
          
          <div className={styles.card}>
            <Quote size={24} className={styles.quoteIcon} />
            <p className={styles.quoteText}>
              &quot;We cut ACOS by 23% in 30 days using the insights. It&apos;s now a weekly must-do for our Amazon ad team.&quot;
            </p>
            <div className={styles.author}>
              <div className={styles.avatar}>MT</div>
              <div>
                <div className={styles.name}>Melissa T.</div>
                <div className={styles.role}>Head of Growth, Maven Lane</div>
              </div>
            </div>
          </div>
          
          <div className={styles.card}>
            <Quote size={24} className={styles.quoteIcon} />
            <p className={styles.quoteText}>
              &quot;The ASIN opportunities alone have unlocked thousands in incremental revenue. Total game changer.&quot;
            </p>
            <div className={styles.author}>
              <div className={styles.avatar}>RP</div>
              <div>
                <div className={styles.name}>Ryan P.</div>
                <div className={styles.role}>Performance Marketing, True Acre Foods</div>
              </div>
            </div>
          </div>
        </div>
        
        <div className={styles.dots}>
          <div className={`${styles.dot} ${styles.dotActive}`}></div>
          <div className={styles.dot}></div>
          <div className={styles.dot}></div>
        </div>
      </div>
    </section>
  );
}
