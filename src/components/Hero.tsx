import Image from 'next/image';
import { ArrowRight, Play, Shield, Zap, TrendingUp } from 'lucide-react';
import styles from './Hero.module.css';

export default function Hero() {
  return (
    <section className={styles.hero}>
      <div className={styles.glowBg}></div>
      <div className={`container ${styles.heroContainer}`}>
        <div className={styles.content}>
          <div className={styles.badge}>
            <span className={styles.dot}></span> Built for Amazon Advertisers
          </div>
          
          <h1 className={styles.title}>
            Shred Wasted Amazon Ad Spend <span className="text-accent">in Minutes</span>
          </h1>
          
          <p className={styles.description}>
            Upload a Sponsored Products search term report and get a prioritized action plan to cut waste, scale profitable keywords, and uncover missed ASIN opportunities.
          </p>
          
          <div className={styles.actions}>
            <button className="btn-primary">
              Start Shredding Your Report <ArrowRight size={18} />
            </button>
            <button className="btn-secondary">
              See How It Works <Play size={18} fill="currentColor" />
            </button>
          </div>
          
          <div className={styles.features}>
            <div className={styles.featureItem}>
              <Shield size={20} className={styles.featureIcon} />
              <div>
                <strong>Secure & Private</strong>
                <span>Your data stays yours</span>
              </div>
            </div>
            <div className={styles.featureItem}>
              <Zap size={20} className={styles.featureIcon} />
              <div>
                <strong>Lightning Fast</strong>
                <span>Results in minutes</span>
              </div>
            </div>
            <div className={styles.featureItem}>
              <TrendingUp size={20} className={styles.featureIcon} />
              <div>
                <strong>Amazon Ads Experts</strong>
                <span>Built by advertisers</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className={styles.mockupContainer}>
          <div className={styles.mockupWrapper}>
            <Image 
              src="/dashboard-mockup.png" 
              alt="SpendShredder Dashboard" 
              width={800} 
              height={500}
              className={styles.mockupImage}
              priority
            />
            <div className={styles.mockupGlow}></div>
          </div>
        </div>
      </div>
    </section>
  );
}
