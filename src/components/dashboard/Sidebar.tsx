'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { 
  Home, 
  FileText, 
  List, 
  PlusCircle, 
  Settings,
  ChevronRight,
  Zap,
  LogOut,
  Users,
  Search
} from 'lucide-react';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [userName, setUserName] = useState<string>('Agency Profile');
  const [initials, setInitials] = useState<string>('U');

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        let name = session.user.user_metadata?.full_name || session.user.user_metadata?.name;
        
        const { data: profile } = await supabase
          .from('profiles')
          .select('contact_name, agency_name')
          .eq('id', session.user.id)
          .single();
          
        if (profile?.agency_name && !name) {
          name = profile.agency_name;
        }
        if (profile?.contact_name) {
          name = profile.contact_name;
        }
        
        if (!name && session.user.email) {
          name = session.user.email.split('@')[0];
        }
        
        const finalName = name || 'Agency Profile';
        setUserName(finalName);
        
        // Compute initials
        const parts = finalName.split(' ');
        if (parts.length > 1) {
          setInitials((parts[0][0] + parts[1][0]).toUpperCase());
        } else {
          setInitials(finalName.substring(0, 2).toUpperCase());
        }
      }
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: <Home size={18} /> },
    { name: 'Clients', path: '/clients', icon: <Users size={18} /> },
    { name: 'Research Lab', path: '/research', icon: <Search size={18} /> },
    { name: 'Reports', path: '#', icon: <FileText size={18} />, isHeader: true },
    { name: 'All Reports', path: '/reports', icon: <List size={18} /> },
    { name: 'New Shred', path: '/reports/new', icon: <PlusCircle size={18} /> },
    { name: 'Settings', path: '/settings', icon: <Settings size={18} />, hasChevron: true },
  ];

  return (
    <aside className={styles.sidebar}>
      <div className={styles.topSection}>
        <div className={styles.brand}>
          <div className={styles.logoIcon}>
            <span className={styles.logoS}>///</span>
          </div>
          <span className={styles.logoText}>SpendShredder</span>
        </div>

        <nav className={styles.nav}>
          {navItems.map((item, index) => (
            item.isHeader ? (
              <div key={index} className={styles.navHeader}>
                {item.icon} {item.name}
              </div>
            ) : (
              <Link 
                key={index} 
                href={item.path}
                className={`${styles.navItem} ${pathname === item.path ? styles.active : ''}`}
              >
                <div className={styles.navItemContent}>
                  {item.icon}
                  <span>{item.name}</span>
                </div>
                {item.hasChevron && <ChevronRight size={16} className={styles.chevron} />}
              </Link>
            )
          ))}
        </nav>
      </div>

      <div className={styles.bottomSection}>
        <div className={styles.ctaCard}>
          <div className={styles.ctaIcon}><Zap size={20} /></div>
          <h4 className={styles.ctaTitle}>Ready to Shred?</h4>
          <p className={styles.ctaDesc}>Upload a search term report and find wasted ad spend in minutes.</p>
          <button className={`btn-primary ${styles.ctaBtn}`} onClick={() => router.push('/reports/new')}>
            <PlusCircle size={16} /> New Shred
          </button>
        </div>

        <div className={styles.profile} onClick={handleLogout}>
          <div className={styles.avatar}>{initials}</div>
          <div className={styles.profileInfo}>
            <div className={styles.profileName} title={userName}>{userName}</div>
            <div className={styles.profileRole}>Beta Tester</div>
          </div>
          <LogOut size={16} className={styles.profileChevron} />
        </div>
      </div>
    </aside>
  );
}
