'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { User, Settings as SettingsIcon, CreditCard, Bell, Shield, LogOut, Loader2, CheckCircle2 } from 'lucide-react';
import TopNav from '@/components/dashboard/TopNav';
import { supabase } from '@/lib/supabase';
import styles from './page.module.css';

type SettingsSection = 'profile' | 'defaults' | 'billing' | 'notifications' | 'security';

export default function SettingsPage() {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<SettingsSection>('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Profile fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [agencyName, setAgencyName] = useState('');

  // Default shred config
  const [targetAcos, setTargetAcos] = useState('30');
  const [riskMode, setRiskMode] = useState('standard');

  useEffect(() => {
    async function loadProfile() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push('/');
          return;
        }

        // Set email (read-only)
        setEmail(user.email || '');

        // Try to get name from profiles table first
        const { data: profile } = await supabase
          .from('profiles')
          .select('contact_name, agency_name')
          .eq('id', user.id)
          .single();

        // Resolve full name: profiles.contact_name → user_metadata → email prefix
        const resolvedName = 
          profile?.contact_name ||
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          (user.email ? user.email.split('@')[0] : '');
        
        setFullName(resolvedName);
        setAgencyName(profile?.agency_name || '');
      } catch (err) {
        console.error('Failed to load profile:', err);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [router]);

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        contact_name: fullName.trim(),
        agency_name: agencyName.trim()
      }, { onConflict: 'id' });

      if (error) throw error;

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save profile:', err);
      alert('Failed to save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const breadcrumbs = [
    { label: 'Settings', href: '/settings' }
  ];

  const navItems: { key: SettingsSection; label: string; icon: React.ReactNode }[] = [
    { key: 'profile', label: 'Profile & Account', icon: <User size={18} /> },
    { key: 'defaults', label: 'Shred Defaults', icon: <SettingsIcon size={18} /> },
    { key: 'billing', label: 'Billing & Usage', icon: <CreditCard size={18} /> },
    { key: 'notifications', label: 'Notifications', icon: <Bell size={18} /> },
    { key: 'security', label: 'Security', icon: <Shield size={18} /> },
  ];

  const renderContent = () => {
    if (loading) {
      return (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '64px' }}>
          <Loader2 size={32} className="animate-spin" style={{ color: 'var(--color-accent-primary)' }} />
        </div>
      );
    }

    switch (activeSection) {
      case 'profile':
        return (
          <>
            {/* Profile Card */}
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>Profile Information</h2>
              <p className={styles.cardDesc}>Update your personal and agency details.</p>

              <div className={styles.formGroup}>
                <label className={styles.label}>Full Name</label>
                <input 
                  type="text" 
                  className={styles.input} 
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Email Address</label>
                <input 
                  type="email" 
                  className={styles.input} 
                  value={email}
                  disabled 
                />
                <span className={styles.helperText}>Contact support to change your login email.</span>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Agency / Company Name</label>
                <input 
                  type="text" 
                  className={styles.input} 
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  placeholder="Your agency or company name"
                />
              </div>

              <div className={styles.cardFooter}>
                {saveSuccess && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontSize: '0.9rem', fontWeight: 600, marginRight: '16px' }}>
                    <CheckCircle2 size={16} /> Saved successfully
                  </span>
                )}
                <button 
                  className={`btn-primary ${styles.saveBtn}`}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : 'Save Changes'}
                </button>
              </div>
            </div>

            {/* Danger Zone */}
            <div className={styles.dangerCard}>
              <h2 className={styles.dangerTitle}>Danger Zone</h2>
              <div className={styles.dangerRow}>
                <div>
                  <div className={styles.dangerLabel}>Log out of all devices</div>
                  <div className={styles.dangerDesc}>You will be required to log back in.</div>
                </div>
                <button className={styles.outlineBtn} onClick={handleLogout}>
                  <LogOut size={16} /> Log Out
                </button>
              </div>
            </div>
          </>
        );

      case 'defaults':
        return (
          <div className={styles.card}>
            <h2 className={styles.cardTitle}>Default Shred Configurations</h2>
            <p className={styles.cardDesc}>Set your baseline rules so you don&apos;t have to enter them every time you run a shred.</p>

            <div className={styles.formGroupRow}>
              <div className={styles.formGroupHalf}>
                <label className={styles.label}>Target ACOS (%)</label>
                <input 
                  type="number" 
                  className={styles.input} 
                  value={targetAcos}
                  onChange={(e) => setTargetAcos(e.target.value)}
                />
              </div>
              <div className={styles.formGroupHalf}>
                <label className={styles.label}>Risk Mode</label>
                <select 
                  className={styles.select} 
                  value={riskMode}
                  onChange={(e) => setRiskMode(e.target.value)}
                >
                  <option value="conservative">Conservative</option>
                  <option value="standard">Standard</option>
                  <option value="aggressive">Aggressive</option>
                </select>
              </div>
            </div>

            <div className={styles.cardFooter}>
              <button className={`btn-primary ${styles.saveBtn}`}>Update Defaults</button>
            </div>
          </div>
        );

      default:
        return (
          <div className={styles.card}>
            <div style={{ textAlign: 'center', padding: '48px 24px' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '16px' }}>🚧</div>
              <h2 className={styles.cardTitle} style={{ marginBottom: '8px' }}>
                {activeSection === 'billing' && 'Billing & Usage'}
                {activeSection === 'notifications' && 'Notifications'}
                {activeSection === 'security' && 'Security'}
              </h2>
              <p className={styles.cardDesc} style={{ margin: 0 }}>
                This section is coming soon. We&apos;re building it out for you.
              </p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className={styles.container}>
      <TopNav breadcrumbs={breadcrumbs} />

      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Account Settings</h1>
          <p className={styles.subtitle}>Manage your profile, default shred configurations, and billing.</p>
        </div>
      </header>

      <div className={styles.grid}>
        
        {/* Left Column - Navigation */}
        <div className={styles.navColumn}>
          <div className={styles.navCard}>
            {navItems.map((item) => (
              <button 
                key={item.key}
                className={`${styles.navItem} ${activeSection === item.key ? styles.navActive : ''}`}
                onClick={() => setActiveSection(item.key)}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right Column - Content */}
        <div className={styles.contentColumn}>
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
