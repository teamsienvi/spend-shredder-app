'use client';

import { useState, useEffect } from 'react';
import { Calendar, ChevronDown, Bell } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './DashboardHeader.module.css';

function getCurrentWeekRange(): string {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  const startStr = weekStart.toLocaleDateString('en-US', opts);
  const endStr = weekEnd.toLocaleDateString('en-US', { ...opts, year: 'numeric' });
  return `${startStr} - ${endStr}`;
}

export default function DashboardHeader() {
  const [firstName, setFirstName] = useState('');

  useEffect(() => {
    async function loadUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      let name = session.user.user_metadata?.full_name || session.user.user_metadata?.name;

      const { data: profile } = await supabase
        .from('profiles')
        .select('contact_name')
        .eq('id', session.user.id)
        .single();

      if (profile?.contact_name) {
        name = profile.contact_name;
      }

      if (!name && session.user.email) {
        name = session.user.email.split('@')[0];
      }

      // Extract first name only for a friendly greeting
      const first = (name || '').split(' ')[0];
      setFirstName(first);
    }
    loadUser();
  }, []);

  return (
    <header className={styles.header}>
      <div>
        <h1 className={styles.title}>
          Welcome back{firstName ? `, ${firstName}` : ''}! <span className={styles.wave}>👋</span>
        </h1>
        <p className={styles.subtitle}>Shred wasted spend. Find opportunities. Grow profitably.</p>
      </div>

      <div className={styles.actions}>
        <button className={styles.datePicker}>
          <Calendar size={16} className={styles.icon} />
          {getCurrentWeekRange()}
          <ChevronDown size={16} className={styles.icon} />
        </button>
        
        <div className={styles.bellWrapper}>
          <button className={styles.bellBtn}>
            <Bell size={20} />
          </button>
        </div>
      </div>
    </header>
  );
}
