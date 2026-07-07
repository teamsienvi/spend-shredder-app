'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import LoginModal from '@/components/auth/LoginModal';
import styles from './Header.module.css';

export default function Header() {
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  return (
    <>
      <header className={styles.header}>
        <div className={`container ${styles.headerContainer}`}>
          <Link href="/" className={styles.logo}>
            <div className={styles.logoIcon}>
              <span className={styles.logoS}>///</span>
            </div>
            <span className={styles.logoText}>SpendShredder</span>
          </Link>
          
          <nav className={styles.nav}>
            <Link href="/#how-it-works" className={styles.navLink}>How It Works</Link>
            <Link href="/#case-studies" className={styles.navLink}>Case Studies</Link>
            <Link href="/pricing" className={styles.navLink}>Pricing</Link>
            <Link href="/#audit" className={styles.navLink}>Audit</Link>
            <button 
              className={styles.navLink} 
              onClick={() => setIsLoginOpen(true)}
            >
              Login
            </button>
            <button 
              className={`btn-primary ${styles.ctaBtn}`}
              onClick={() => setIsLoginOpen(true)}
            >
              Start Shredding <ArrowRight size={16} />
            </button>
          </nav>
        </div>
      </header>

      <LoginModal 
        isOpen={isLoginOpen} 
        onClose={() => setIsLoginOpen(false)} 
      />
    </>
  );
}
