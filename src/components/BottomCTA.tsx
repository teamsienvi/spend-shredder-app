import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import styles from './BottomCTA.module.css';

export default function BottomCTA() {
  return (
    <section className={styles.ctaSection}>
      <div className="container">
        <div className={styles.banner}>
          <div className={styles.imageContainer}>
            <Image 
              src="/paper-shredder.png" 
              alt="Paper Shredder" 
              width={200} 
              height={200} 
              className={styles.image}
            />
          </div>
          
          <div className={styles.content}>
            <h2 className={styles.title}>Ready to Shred Wasted Spend?</h2>
            <p className={styles.desc}>Upload your search term report and start seeing results in minutes.</p>
          </div>
          
          <div className={styles.actions}>
            <button className={`btn-primary ${styles.btn}`}>
              Start Shredding Now <ArrowRight size={18} />
            </button>
            <div className={styles.subtext}>No credit card required</div>
          </div>
        </div>
      </div>
    </section>
  );
}
