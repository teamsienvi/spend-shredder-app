/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, @next/next/no-img-element */
'use client';

import { useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Upload,
  Globe,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ImageIcon,
  X,
  Rocket,
  Check,
  Sparkles,
  CircleCheckBig,
  FileText,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './ClientWizardModal.module.css';

const STEPS = [
  { label: 'Company Info', desc: 'Name & details' },
  { label: 'Brand Assets', desc: 'Logo & identity' },
  { label: 'Marketplaces', desc: 'Where you sell' },
  { label: 'Intake Strategy', desc: 'Goals & fit' },
  { label: 'Intake Operations', desc: 'Market & compliance' },
  { label: 'Review', desc: 'Confirm & launch' },
];

const MARKETPLACES = [
  { id: 'us', flagUrl: 'https://flagcdn.com/w80/us.png', code: 'US', label: 'United States' },
  { id: 'ca', flagUrl: 'https://flagcdn.com/w80/ca.png', code: 'CA', label: 'Canada' },
  { id: 'gb', flagUrl: 'https://flagcdn.com/w80/gb.png', code: 'GB', label: 'United Kingdom' },
  { id: 'de', flagUrl: 'https://flagcdn.com/w80/de.png', code: 'DE', label: 'Germany' },
  { id: 'fr', flagUrl: 'https://flagcdn.com/w80/fr.png', code: 'FR', label: 'France' },
  { id: 'it', flagUrl: 'https://flagcdn.com/w80/it.png', code: 'IT', label: 'Italy' },
  { id: 'es', flagUrl: 'https://flagcdn.com/w80/es.png', code: 'ES', label: 'Spain' },
  { id: 'au', flagUrl: 'https://flagcdn.com/w80/au.png', code: 'AU', label: 'Australia' },
  { id: 'jp', flagUrl: 'https://flagcdn.com/w80/jp.png', code: 'JP', label: 'Japan' },
];

const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$', flagUrl: 'https://flagcdn.com/w40/us.png' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', flagUrl: 'https://flagcdn.com/w40/ca.png' },
  { code: 'GBP', name: 'British Pound', symbol: '£', flagUrl: 'https://flagcdn.com/w40/gb.png' },
  { code: 'EUR', name: 'Euro', symbol: '€', flagUrl: 'https://flagcdn.com/w40/eu.png' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', flagUrl: 'https://flagcdn.com/w40/au.png' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', flagUrl: 'https://flagcdn.com/w40/jp.png' },
];

const STEP_TITLES = [
  { title: 'Tell us about your company', sub: "We'll use this to personalize your reports and action packs." },
  { title: 'Upload your brand logo', sub: 'Your logo will appear on generated reports and exported action packs. You can always change this later.' },
  { title: 'Where do you sell?', sub: 'Select the Amazon marketplaces you advertise on. This helps us calibrate benchmarks and thresholds for your shred reports.' },
  { title: 'Strategy & Positioning', sub: 'Let us understand your business goals, target audience, and listing readiness.' },
  { title: 'Operations & Market', sub: 'Help us map out your competitors, search intent, and operational constraints.' },
  { title: "You're all set!", sub: "Here's a quick summary of your setup. You can edit any of these later in Settings." },
];

const ENCOURAGEMENTS = [
  { title: 'Great start!', desc: "Next we'll add your brand logo so reports look professional." },
  { title: 'Looking good!', desc: "Next, tell us which marketplaces you sell on." },
  { title: 'Halfway there!', desc: "Next we have a few questions to understand your strategy." },
  { title: 'Deep dive!', desc: "This helps us tailor our insights specifically to your brand." },
  { title: 'Almost done!', desc: "Just one more step to review your setup." },
  { title: 'Ready to shred!', desc: "Hit 'Create Client' to add them to your dashboard." },
];

const DEFAULT_AVATARS = [
  'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
  'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)',
  'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 99%, #fecfef 100%)',
  'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)'
];

export default function ClientWizardModal({ isOpen, onClose, initialData }: { isOpen: boolean, onClose: () => void, initialData?: any }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentStep, setCurrentStep] = useState(0);
  const [completed, setCompleted] = useState(false);

  const qData = initialData?.questionnaire_data || {};

  // Step 1 — Company Info
  const [companyName, setCompanyName] = useState(initialData?.companyName || '');
  const [contactName, setContactName] = useState(qData.contactName || '');
  const [website, setWebsite] = useState(qData.website || '');
  const [industry, setIndustry] = useState(initialData?.industry || '');

  // Step 2 — Brand Assets
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoFileName, setLogoFileName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<string>(qData.selectedAvatar || DEFAULT_AVATARS[0]);

  // Step 3 — Marketplaces
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(initialData?.selected_marketplaces || []);
  const [currency, setCurrency] = useState(initialData?.default_currency || 'USD');

  // Step 4 — Intake Strategy
  const [q1, setQ1] = useState(qData.q1 || '');
  const [q2, setQ2] = useState(qData.q2 || '');
  const [q3, setQ3] = useState(qData.q3 || '');
  const [q4, setQ4] = useState(qData.q4 || '');
  const [q5, setQ5] = useState(qData.q5 || '');
  const [q6, setQ6] = useState(qData.q6 || '');
  const [q7, setQ7] = useState(qData.q7 || '');
  const [q8, setQ8] = useState(qData.q8 || '');
  const [q9, setQ9] = useState(qData.q9 || '');
  const [q10, setQ10] = useState(qData.q10 || '');
  const [q11, setQ11] = useState(qData.q11 || '');
  const [q12, setQ12] = useState(qData.q12 || '');
  const [q13, setQ13] = useState(qData.q13 || '');
  const [q14, setQ14] = useState(qData.q14 || '');
  const [q15, setQ15] = useState(qData.q15 || '');
  const [q16, setQ16] = useState(qData.q16 || '');
  const [q17, setQ17] = useState(qData.q17 || '');
  const [q18, setQ18] = useState(qData.q18 || '');
  const [q19, setQ19] = useState(qData.q19 || '');

  // Step 5 — Intake Operations
  const [q20, setQ20] = useState(qData.q20 || '');
  const [q21, setQ21] = useState(qData.q21 || '');
  const [q22, setQ22] = useState(qData.q22 || '');
  const [q23, setQ23] = useState(qData.q23 || '');
  const [q24, setQ24] = useState(qData.q24 || '');
  const [q25, setQ25] = useState(qData.q25 || '');
  const [q26, setQ26] = useState(qData.q26 || '');
  const [q27, setQ27] = useState(qData.q27 || '');
  const [q28, setQ28] = useState(qData.q28 || '');

  const handleLogoSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  }, []);

  const removeLogo = useCallback(() => {
    setLogoPreview(null);
    setLogoFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const toggleMarket = useCallback((id: string) => {
    setSelectedMarkets((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  }, []);

  const next = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setCompleted(true);
    }
  };

  const back = () => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goToStep = (step: number) => {
    if (step < currentStep) setCurrentStep(step);
  };

  const createClient = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const questionnaireData = {
          companyName, contactName, industry, website, selectedAvatar,
          q1, q2, q3, q4, q5, q6, q7, q8, q9, q10,
          q11, q12, q13, q14, q15, q16, q17, q18, q19,
          q20, q21, q22, q23, q24, q25, q26, q27, q28
        };

        // Upsert profile (ensure row exists so foreign key doesn't fail, and mark onboarding as complete)
        const { error: profileError } = await supabase.from('profiles').upsert({
          id: user.id,
          has_completed_onboarding: true
        }, { onConflict: 'id' });
        
        if (profileError) throw profileError;

        if (initialData?.id) {
          // Update existing client
          const { error: updateError } = await supabase.from('client_intakes').update({
            selected_marketplaces: selectedMarkets,
            default_currency: currency,
            questionnaire_data: questionnaireData
          }).eq('id', initialData.id);
          
          if (updateError) throw updateError;
        } else {
          // Insert new client
          const { error: intakeError } = await supabase.from('client_intakes').insert({
            profile_id: user.id,
            selected_marketplaces: selectedMarkets,
            default_currency: currency,
            questionnaire_data: questionnaireData
          });

          if (intakeError) throw intakeError;
        }
      }
    } catch (err: any) {
      console.error('Error saving onboarding data:', err);
      alert('Failed to save client: ' + (err.message || 'Unknown database error. Check console.'));
      return; // Stop here, don't close modal or set completed
    }
    
    localStorage.setItem('onboardingCompleted', 'true');
    onClose();
  };

  const stepInfo = STEP_TITLES[currentStep];
  const encouragement = ENCOURAGEMENTS[currentStep];

  const nextLabel = (() => {
    switch (currentStep) {
      case 0: return 'Continue to Brand Assets';
      case 1: return 'Continue to Marketplaces';
      case 2: return 'Continue to Strategy';
      case 3: return 'Continue to Operations';
      case 4: return 'Continue to Review';
      case 5: return initialData ? 'Save Changes' : 'Create Client';
      default: return 'Continue';
    }
  })();

  // ── Right sidebar ──
  function renderRightSidebar() {
    return (
      <div className={styles.rightSidebar}>
        {/* Onboarding Progress */}
        <div className={styles.progressCard}>
          <div className={styles.progressCardTitle}>Onboarding Progress</div>
          <div className={styles.sidebarSteps}>
            {STEPS.map((step, i) => {
              const isDone = i < currentStep;
              const isActive = i === currentStep;
              const isLast = i === STEPS.length - 1;
              return (
                <div key={i} className={styles.sidebarStep}>
                  <div className={styles.sidebarStepIndicator}>
                    <div
                      className={`${styles.sidebarStepCircle} ${isActive ? styles.sidebarStepCircleActive : ''} ${isDone ? styles.sidebarStepCircleDone : ''}`}
                    >
                      {isDone ? <Check size={14} /> : i + 1}
                    </div>
                    {!isLast && (
                      <div className={`${styles.sidebarStepLine} ${isDone ? styles.sidebarStepLineDone : ''}`} />
                    )}
                  </div>
                  <div className={styles.sidebarStepContent}>
                    <div className={`${styles.sidebarStepLabel} ${isActive ? styles.sidebarStepLabelActive : ''} ${isDone ? styles.sidebarStepLabelDone : ''}`}>
                      {step.label}
                    </div>
                    <div className={styles.sidebarStepDesc}>{step.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Your Selection */}
        <div className={styles.selectionCard}>
          <div className={styles.selectionCardTitle}>Your Selection</div>

          <div className={styles.selectionRow}>
            <span className={styles.selectionRowLabel}>
              Marketplaces ({selectedMarkets.length})
            </span>
            {currentStep > 2 && (
              <button className={styles.editBtn} onClick={() => goToStep(2)}>Edit</button>
            )}
          </div>
          {selectedMarkets.length > 0 && (
            <div style={{ paddingBottom: 12 }}>
              <div className={styles.selectionChips}>
                {selectedMarkets.map((id) => {
                  const m = MARKETPLACES.find((mp) => mp.id === id);
                  return (
                    <span key={id} className={styles.selectionChip}>
                      <img src={m?.flagUrl} alt={m?.code} className={styles.selectionChipFlag} /> {m?.code}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className={styles.selectionRow}>
            <span className={styles.selectionRowLabel}>Default Currency</span>
            <span className={styles.selectionRowValue}>{currency}</span>
          </div>
        </div>

        {/* Encouragement */}
        <div className={styles.encouragementCard}>
          <div className={styles.encouragementIcon}>
            <Sparkles size={18} />
          </div>
          <div className={styles.encouragementContent}>
            <div className={styles.encouragementTitle}>{encouragement.title}</div>
            <div className={styles.encouragementDesc}>{encouragement.desc}</div>
          </div>
        </div>
      </div>
    );
  }

  // ── Success screen ──
  if (!isOpen) return null;

  if (completed) {
    return (
      <div className={styles.modalOverlay}>
        <div className={styles.modalContent}>
          <div className={styles.container}>
            <div className={styles.successScreen}>
              <div className={styles.successIconWrapper}>
                <CheckCircle2 size={36} color="#22c55e" />
              </div>
              <h2 className={styles.successTitle}>
                {companyName ? `${companyName} is ready!` : 'Client is ready!'}
              </h2>
              <p className={styles.successSubtitle}>
                The client profile is set up. Close this window to view them in your dashboard.
              </p>
              <button className={styles.successBtn} onClick={createClient}>
                Done <Rocket size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Step content ──
  function renderStep() {
    switch (currentStep) {
      case 0:
        return (
          <div className={styles.formCard}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Company / Brand Name <span style={{color: '#ef4444'}}>*</span></label>
              <input
                type="text"
                className={styles.input}
                placeholder="e.g. Acme Commerce"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>

            <div className={styles.formRow}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Primary Contact Name</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="John Doe"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>
                  Industry
                  <span className={styles.labelOptional}>(optional)</span>
                </label>
                <select
                  className={styles.select}
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                >
                  <option value="">Select industry...</option>
                  <option value="health">Health & Beauty</option>
                  <option value="electronics">Electronics</option>
                  <option value="home">Home & Kitchen</option>
                  <option value="sports">Sports & Outdoors</option>
                  <option value="fashion">Fashion & Apparel</option>
                  <option value="toys">Toys & Games</option>
                  <option value="grocery">Grocery & Gourmet</option>
                  <option value="pet">Pet Supplies</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>
                Website
                <span className={styles.labelOptional}>(optional)</span>
              </label>
              <input
                type="url"
                className={styles.input}
                placeholder="https://yourcompany.com"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>
          </div>
        );

      case 1:
        return (
          <div className={styles.formCard}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Company Logo (Optional)</label>
              <div className={styles.logoUploadArea}>
                <div 
                  className={`${styles.logoPreview} ${logoPreview ? styles.logoPreviewHasImage : ''}`}
                  style={{ background: logoPreview ? 'transparent' : selectedAvatar }}
                >
                  {logoPreview ? (
                    <>
                      <img src={logoPreview} alt="Logo" className={styles.logoImage} />
                      <button className={styles.removeLogoBtn} onClick={removeLogo}>
                        <X size={12} />
                      </button>
                    </>
                  ) : (
                    <span style={{ color: 'white', fontWeight: 700, fontSize: '2.5rem' }}>
                      {companyName ? companyName.charAt(0).toUpperCase() : 'C'}
                    </span>
                  )}
                </div>
                <div className={styles.logoUploadContent}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    style={{ display: 'none' }}
                    onChange={handleLogoSelect}
                  />
                  <button
                    className={styles.uploadBtn}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={16} />
                    {logoPreview ? 'Replace Logo' : 'Upload Custom Logo'}
                  </button>
                  <div className={styles.uploadHint} style={{ marginTop: '12px' }}>
                    Or select a default avatar:
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      {DEFAULT_AVATARS.map((bg, i) => (
                        <div 
                          key={i} 
                          onClick={() => { setSelectedAvatar(bg); setLogoPreview(null); setLogoFileName(''); }}
                          style={{ 
                            width: '28px', height: '28px', borderRadius: '50%', background: bg, cursor: 'pointer',
                            border: selectedAvatar === bg && !logoPreview ? '2px solid #111' : '2px solid transparent',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <>
            <div className={styles.formCard}>
              <div className={styles.formCardTitle}>Amazon Marketplaces</div>
              <div className={styles.marketplaceGrid}>
                {MARKETPLACES.map((m) => {
                  const isActive = selectedMarkets.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      className={`${styles.marketplaceCard} ${isActive ? styles.marketplaceCardActive : ''}`}
                      onClick={() => toggleMarket(m.id)}
                    >
                      <img src={m.flagUrl} alt={m.label} className={styles.flagImage} />
                      <div className={styles.marketplaceInfo}>
                        <span className={styles.marketplaceCode}>{m.code}</span>
                        <span className={styles.marketplaceName}>{m.label}</span>
                      </div>
                      <div className={styles.marketplaceCheck}>
                        <div className={`${styles.checkCircle} ${isActive ? styles.checkCircleActive : ''}`}>
                          {isActive && <Check size={13} color="white" />}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className={styles.formCardTitle}>Default Currency</div>
              <div className={styles.currencyGrid}>
                {CURRENCIES.map((c) => (
                  <button
                    key={c.code}
                    className={`${styles.currencyCard} ${currency === c.code ? styles.currencyCardActive : ''}`}
                    onClick={() => setCurrency(c.code)}
                  >
                    <img src={c.flagUrl} alt={c.code} className={styles.currencyFlag} />
                    <div className={styles.currencyInfo}>
                      <span className={styles.currencyCode}>
                        {c.symbol} {c.code}
                        {currency === c.code && <Check size={12} className={styles.currencyCheck} />}
                      </span>
                      <span className={styles.currencyName}>{c.name}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className={styles.selectionCount}>
                <CircleCheckBig size={16} />
                {selectedMarkets.length} marketplace{selectedMarkets.length !== 1 ? 's' : ''} selected
              </div>
            </div>
          </>
        );

      case 3:
        return (
          <>
            <div className={styles.formCard}>
              <div className={styles.formCardTitle}>1. Business Goals & Guardrails</div>
              <div className={styles.formGroup}>
                <label className={styles.label}>1. What is your main goal for the next 90 days on Amazon? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q1} onChange={(e) => setQ1(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>2. What is your target ACOS, break-even ACOS, or profit goal? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q2} onChange={(e) => setQ2(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>3. Which ASINs or product lines are the highest priority? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q3} onChange={(e) => setQ3(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>4. What monthly budget range are you comfortable with? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q4} onChange={(e) => setQ4(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>5. Are there any inventory, restock, or margin constraints we need to respect? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q5} onChange={(e) => setQ5(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>6. Are there any products, terms, or actions you do not want us touching? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q6} onChange={(e) => setQ6(e.target.value)} />
              </div>
            </div>

            <div className={styles.formCard} style={{ marginTop: 24 }}>
              <div className={styles.formCardTitle}>2. Product & Product-Market Fit</div>
              <div className={styles.formGroup}>
                <label className={styles.label}>7. What problem does the product solve, and who is the ideal customer? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q7} onChange={(e) => setQ7(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>8. What are the top 3 reasons a shopper should buy your product instead of a competitor? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q8} onChange={(e) => setQ8(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>9. What proof do you have that customers value this difference? (reviews, repeat rate, DTC sales, etc.) <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q9} onChange={(e) => setQ9(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>10. Who is the product not for? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q10} onChange={(e) => setQ10(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>11. What are the most common objections before purchase? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q11} onChange={(e) => setQ11(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>12. What are the top reasons for returns, refunds, or poor reviews? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q12} onChange={(e) => setQ12(e.target.value)} />
              </div>
            </div>

            <div className={styles.formCard} style={{ marginTop: 24 }}>
              <div className={styles.formCardTitle}>3. Listing Conversion Readiness</div>
              <div className={styles.formGroup}>
                <label className={styles.label}>13. Is the main image strong enough to win the click? If not, what needs to change? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q13} onChange={(e) => setQ13(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>14. Is the title clear, benefit-led, and easy to understand in a few seconds? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q14} onChange={(e) => setQ14(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>15. Do the bullets, A+ content, and video clearly explain the product and its differentiation? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q15} onChange={(e) => setQ15(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>16. What are your current review count and star rating, and how do they compare to key competitors? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q16} onChange={(e) => setQ16(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>17. How is your price positioned versus the top competitors? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q17} onChange={(e) => setQ17(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>18. Is the pack size, quantity, or value proposition obvious on the listing? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q18} onChange={(e) => setQ18(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>19. What do you believe is the biggest conversion blocker on the page today? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q19} onChange={(e) => setQ19(e.target.value)} />
              </div>
            </div>
          </>
        );

      case 4:
        return (
          <>
            <div className={styles.formCard}>
              <div className={styles.formCardTitle}>4. Market, Competitors, and Search Intent</div>
              <div className={styles.formGroup}>
                <label className={styles.label}>20. Who are your top 3 to 5 direct competitors on Amazon? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q20} onChange={(e) => setQ20(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>21. Which search terms matter most to your category and product? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q21} onChange={(e) => setQ21(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>22. Which search terms are likely to waste spend or attract the wrong shopper? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q22} onChange={(e) => setQ22(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>23. Are there any seasonal peaks, promo periods, or launches coming up? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q23} onChange={(e) => setQ23(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>24. What has already worked or failed in advertising so far? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q24} onChange={(e) => setQ24(e.target.value)} />
              </div>
            </div>

            <div className={styles.formCard} style={{ marginTop: 24 }}>
              <div className={styles.formCardTitle}>5. Operations, Compliance, and Access</div>
              <div className={styles.formGroup}>
                <label className={styles.label}>25. Are you FBA or FBM, and have you had any stockouts or supply issues recently? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q25} onChange={(e) => setQ25(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>26. Are there any claim, compliance, or category restrictions we need to follow? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q26} onChange={(e) => setQ26(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>27. Do you already have approved images, video, brand messaging, and comparison points? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q27} onChange={(e) => setQ27(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label className={styles.label}>28. Who approves listing changes, creative changes, and advertising changes? <span style={{color: '#ef4444'}}>*</span></label>
                <textarea className={styles.textarea} value={q28} onChange={(e) => setQ28(e.target.value)} />
              </div>
            </div>
          </>
        );

      case 5:
        return (
          <div className={styles.formCard}>
            <div className={styles.reviewGrid}>
              <div className={styles.reviewItem}>
                <div className={styles.reviewIcon}>
                  <Building2 size={20} />
                </div>
                <div className={styles.reviewContent}>
                  <div className={styles.reviewLabel}>Company</div>
                  <div className={styles.reviewValue}>
                    {companyName || '—'}
                    {industry && ` · ${industry.charAt(0).toUpperCase() + industry.slice(1)}`}
                  </div>
                </div>
              </div>

              <div className={styles.reviewItem}>
                <div className={styles.reviewIcon}>
                  <ImageIcon size={20} />
                </div>
                <div className={styles.reviewContent}>
                  <div className={styles.reviewLabel}>Brand Logo</div>
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo" className={styles.reviewLogoThumb} />
                  ) : (
                    <div 
                      style={{ 
                        width: '32px', height: '32px', borderRadius: '6px', background: selectedAvatar, 
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 600 
                      }}
                    >
                      {companyName ? companyName.charAt(0).toUpperCase() : 'C'}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.reviewItem}>
                <div className={styles.reviewIcon}>
                  <Globe size={20} />
                </div>
                <div className={styles.reviewContent}>
                  <div className={styles.reviewLabel}>Marketplaces · {currency}</div>
                  <div className={styles.reviewChips}>
                    {selectedMarkets.length > 0
                      ? selectedMarkets.map((id) => {
                          const m = MARKETPLACES.find((mp) => mp.id === id);
                          return (
                            <span key={id} className={styles.reviewChip}>
                              <img src={m?.flagUrl} alt={m?.code} className={styles.reviewChipFlag} /> {m?.label}
                            </span>
                          );
                        })
                      : <div className={styles.reviewValue}>None selected</div>}
                  </div>
                </div>
              </div>

              <div className={styles.reviewItem}>
                <div className={styles.reviewIcon}>
                  <FileText size={20} />
                </div>
                <div className={styles.reviewContent}>
                  <div className={styles.reviewLabel}>Intake Questionnaire</div>
                  <div className={styles.reviewValue}>
                    28 questions answered
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
    }
  }

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <button className={styles.closeBtn} onClick={onClose}>
          <X size={20} />
        </button>
        <div className={styles.container}>
      {/* Header */}
      <div className={styles.stepLabel}>Step {currentStep + 1} of {STEPS.length}</div>
      <h1 className={styles.title}>{stepInfo.title}</h1>
      <p className={styles.subtitle}>{stepInfo.sub}</p>
 
      {/* Progress Bar */}
      <div className={styles.progressBar}>
        {STEPS.map((_, i) => {
          const isDone = i < currentStep;
          const isActive = i === currentStep;
          const isLast = i === STEPS.length - 1;
          return (
            <div key={i} className={styles.progressStep}>
              <div
                className={`${styles.progressCircle} ${isActive ? styles.progressCircleActive : ''} ${isDone ? styles.progressCircleDone : ''}`}
              >
                {isDone ? <Check size={16} /> : i + 1}
              </div>
              {!isLast && (
                <div
                  className={`${styles.progressLine} ${isDone ? styles.progressLineDone : ''} ${isActive ? styles.progressLineActive : ''}`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Content */}
      <div className={styles.contentGrid}>
        <div className={styles.mainContent}>
          {renderStep()}

          <div className={styles.actions}>
            {currentStep > 0 ? (
              <button className={styles.backBtn} onClick={back}>
                <ArrowLeft size={16} /> Back
              </button>
            ) : (
              <div />
            )}

            <button 
              className={styles.nextBtn} 
              onClick={next}
              disabled={
                (currentStep === 0 && !companyName.trim()) ||
                (currentStep === 2 && selectedMarkets.length === 0) ||
                (currentStep === 3 && (
                  !q1.trim() || !q2.trim() || !q3.trim() || !q4.trim() || !q5.trim() || !q6.trim() || !q7.trim() || !q8.trim() || !q9.trim() || !q10.trim() || !q11.trim() || !q12.trim() || !q13.trim() || !q14.trim() || !q15.trim() || !q16.trim() || !q17.trim() || !q18.trim() || !q19.trim()
                )) ||
                (currentStep === 4 && (
                  !q20.trim() || !q21.trim() || !q22.trim() || !q23.trim() || !q24.trim() || !q25.trim() || !q26.trim() || !q27.trim() || !q28.trim()
                ))
              }
            >
              {currentStep === STEPS.length - 1 ? (
                <>{initialData ? 'Save Changes' : 'Create Client'} <Rocket size={16} /></>
              ) : (
                <>{nextLabel} <ArrowRight size={16} /></>
              )}
            </button>
          </div>
        </div>

        {renderRightSidebar()}
      </div>
    </div>
      </div>
    </div>
  );
}
