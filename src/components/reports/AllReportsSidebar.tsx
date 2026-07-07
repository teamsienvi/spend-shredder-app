'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { HelpCircle, Lightbulb, ChevronDown, Send, Paperclip, X, Loader2, CheckCircle2, Mail } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './AllReportsSidebar.module.css';

const FAQ_ITEMS = [
  {
    q: 'What file format should I export from Amazon?',
    a: 'Go to Amazon Seller Central → Advertising → Bulk Operations → Download. Export as .xlsx (Excel). SpendShredder will automatically read all sheets including Campaigns, Ad Groups, Keywords, and Search Terms.'
  },
  {
    q: 'How long does a shred take?',
    a: 'Most reports process in 30–90 seconds depending on file size. Reports with 1,000+ rows may take up to 2 minutes. You\'ll see a live progress indicator.'
  },
  {
    q: 'What is the Action Pack?',
    a: 'The Action Pack is a ready-to-upload CSV file containing all recommended changes (bid adjustments, negative keywords, paused items). Download it and upload directly to Amazon Bulk Operations.'
  },
  {
    q: 'Can I undo changes from an Action Pack?',
    a: 'Yes. Before uploading to Amazon, review the Action Pack CSV. You can edit or remove any rows. SpendShredder never makes changes directly to your Amazon account.'
  },
];

export default function AllReportsSidebar() {
  const [loading, setLoading] = useState(true);
  const [reportCount, setReportCount] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [showContactForm, setShowContactForm] = useState(false);

  // Contact form state
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactDetails, setContactDetails] = useState('');
  const [contactImage, setContactImage] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function fetchUsage() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { setLoading(false); return; }

        // Pre-fill user email
        setContactEmail(user.email || '');

        const { count } = await supabase
          .from('shred_reports')
          .select('id', { count: 'exact', head: true })
          .eq('profile_id', user.id);

        setReportCount(count || 0);
      } catch (err) {
        console.error('Failed to fetch usage:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchUsage();
  }, []);

  const handleSendSupport = () => {
    if (!contactSubject.trim() || !contactDetails.trim()) return;

    setSending(true);

    // Compose mailto body
    const body = [
      `From: ${contactEmail}`,
      `Subject: ${contactSubject}`,
      '',
      contactDetails,
      '',
      contactImage ? `[Image attached: ${contactImage.name}]` : '',
      '',
      '---',
      'Sent from SpendShredder Support Form'
    ].filter(Boolean).join('\n');

    const mailtoUrl = `mailto:tech@sienvi.com?subject=${encodeURIComponent(`[SpendShredder Support] ${contactSubject}`)}&body=${encodeURIComponent(body)}`;
    
    window.open(mailtoUrl, '_blank');
    
    setTimeout(() => {
      setSending(false);
      setSent(true);
      setTimeout(() => {
        setSent(false);
        setShowContactForm(false);
        setContactSubject('');
        setContactDetails('');
        setContactImage(null);
      }, 2500);
    }, 500);
  };

  const reportsPercent = Math.min((reportCount / 50) * 100, 100);
  const insightsPercent = Math.min((reportCount / 25) * 100, 100);

  return (
    <div className={styles.sidebar}>
      
      {/* FAQ & Support */}
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.iconWrapper}>
            <HelpCircle size={18} />
          </div>
          <h3 className={styles.title}>Help & Support</h3>
        </div>

        <div className={styles.faqList}>
          {FAQ_ITEMS.map((item, i) => (
            <div key={i} className={styles.faqItem}>
              <button 
                className={`${styles.faqQuestion} ${openFaq === i ? styles.faqOpen : ''}`}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
              >
                <span>{item.q}</span>
                <ChevronDown size={14} className={styles.faqChevron} />
              </button>
              {openFaq === i && (
                <div className={styles.faqAnswer}>{item.a}</div>
              )}
            </div>
          ))}
        </div>

        {!showContactForm ? (
          <button className={styles.secondaryBtn} onClick={() => setShowContactForm(true)}>
            <Mail size={14} /> Contact Support
          </button>
        ) : (
          <div className={styles.contactForm}>
            <div className={styles.contactHeader}>
              <span className={styles.contactTitle}>Contact Support</span>
              <button className={styles.contactClose} onClick={() => setShowContactForm(false)}>
                <X size={14} />
              </button>
            </div>
            <p className={styles.contactDesc}>
              Send us a message at <strong>tech@sienvi.com</strong>
            </p>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Your Email</label>
              <input 
                type="email" 
                className={styles.formInput} 
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="your@email.com"
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Subject</label>
              <input 
                type="text" 
                className={styles.formInput} 
                value={contactSubject}
                onChange={(e) => setContactSubject(e.target.value)}
                placeholder="e.g. Report not generating"
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Details</label>
              <textarea 
                className={styles.formTextarea} 
                value={contactDetails}
                onChange={(e) => setContactDetails(e.target.value)}
                placeholder="Describe the issue in detail..."
                rows={4}
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Image Proof (optional)</label>
              <input 
                ref={fileInputRef}
                type="file" 
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => setContactImage(e.target.files?.[0] || null)}
              />
              {contactImage ? (
                <div className={styles.imagePreview}>
                  <Paperclip size={12} />
                  <span className={styles.imageName}>{contactImage.name}</span>
                  <button className={styles.imageRemove} onClick={() => { setContactImage(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}>
                    <X size={12} />
                  </button>
                </div>
              ) : (
                <button className={styles.uploadBtn} onClick={() => fileInputRef.current?.click()}>
                  <Paperclip size={14} /> Attach Screenshot
                </button>
              )}
            </div>

            <button 
              className={styles.sendBtn}
              onClick={handleSendSupport}
              disabled={sending || !contactSubject.trim() || !contactDetails.trim()}
            >
              {sent ? (
                <><CheckCircle2 size={14} /> Opened in Email Client</>
              ) : sending ? (
                <><Loader2 size={14} className="animate-spin" /> Opening...</>
              ) : (
                <><Send size={14} /> Send via Email</>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Usage - Live Data */}
      <div className={styles.card}>
        <div className={styles.headerSplit}>
          <h3 className={styles.title}>Usage</h3>
          <span className={styles.resetsText}>Resets in 14 days</span>
        </div>

        <div className={styles.usageItem}>
          <div className={styles.usageHeader}>
            <span className={styles.usageLabel}>Reports</span>
            <span className={styles.usageValue}>{loading ? '...' : `${reportCount} / 50`}</span>
          </div>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: loading ? '0%' : `${reportsPercent}%` }}></div>
          </div>
        </div>

        <div className={styles.usageItem}>
          <div className={styles.usageHeader}>
            <span className={styles.usageLabel}>Ad Shredder AI insights</span>
            <span className={styles.usageValue}>{loading ? '...' : `${reportCount} / 25`}</span>
          </div>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: loading ? '0%' : `${insightsPercent}%` }}></div>
          </div>
        </div>

        <div className={styles.usageItem}>
          <div className={styles.usageHeader}>
            <span className={styles.usageLabel}>Storage</span>
            <span className={styles.usageValue}>— / 10 GB</span>
          </div>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: '0%' }}></div>
          </div>
        </div>

        <Link href="/settings" className={styles.secondaryBtn} style={{ textDecoration: 'none', display: 'flex', textAlign: 'center' }}>
          View billing &amp; usage
        </Link>
      </div>

      {/* Pro Tip */}
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.iconWrapperOrange}>
            <Lightbulb size={18} />
          </div>
          <h3 className={styles.title}>Pro Tip</h3>
        </div>
        <p className={styles.desc}>Save time by using Saved Filters to quickly find the reports that matter most.</p>
        <button className={styles.secondaryBtn}>
          Create a Saved Filter
        </button>
      </div>

    </div>
  );
}
