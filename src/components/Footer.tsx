import Link from 'next/link';
import { ArrowRight, Briefcase, PlayCircle, Mail } from 'lucide-react';
import styles from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.footerContainer}`}>
        <div className={styles.brandCol}>
          <Link href="/" className={styles.logo}>
            <div className={styles.logoIcon}>
              <span className={styles.logoS}>///</span>
            </div>
            <span className={styles.logoText}>SpendShredder</span>
          </Link>
          <p className={styles.brandDesc}>
            Helping Amazon advertisers cut waste, find opportunities, and scale profit.
          </p>
          <div className={styles.socials}>
            <a href="#" className={styles.socialIcon}><Briefcase size={18} /></a>
            <a href="#" className={styles.socialIcon}><PlayCircle size={18} /></a>
            <a href="#" className={styles.socialIcon}><Mail size={18} /></a>
          </div>
        </div>
        
        <div className={styles.linksCol}>
          <h4 className={styles.colTitle}>PRODUCT</h4>
          <ul className={styles.linkList}>
            <li><Link href="#">How It Works</Link></li>
            <li><Link href="#">Pricing</Link></li>
            <li><Link href="#">Audit</Link></li>
          </ul>
        </div>
        
        <div className={styles.linksCol}>
          <h4 className={styles.colTitle}>RESOURCES</h4>
          <ul className={styles.linkList}>
            <li><Link href="#">Case Studies</Link></li>
            <li><Link href="#">Blog</Link></li>
            <li><Link href="#">Help Center</Link></li>
          </ul>
        </div>
        
        <div className={styles.linksCol}>
          <h4 className={styles.colTitle}>COMPANY</h4>
          <ul className={styles.linkList}>
            <li><Link href="#">About Us</Link></li>
            <li><Link href="#">Contact</Link></li>
            <li><Link href="#">Privacy Policy</Link></li>
            <li><Link href="#">Terms of Service</Link></li>
          </ul>
        </div>
        
        <div className={styles.newsletterCol}>
          <h4 className={styles.colTitle}>STAY UPDATED</h4>
          <p className={styles.newsletterDesc}>Get Amazon Ads tips and product updates.</p>
          <form className={styles.form}>
            <input type="email" placeholder="Enter your email" className={styles.input} />
            <button type="button" className={styles.submitBtn}>
              <ArrowRight size={16} />
            </button>
          </form>
        </div>
      </div>
      
      <div className={styles.bottomBar}>
        <div className="container">
          <p>© {new Date().getFullYear()} SpendShredder. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
