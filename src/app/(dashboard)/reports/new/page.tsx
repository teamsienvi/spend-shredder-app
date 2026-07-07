'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { FilePlus, Calendar, Save, ArrowRight, Loader2, Building2, CheckCircle, Download } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import TopNav from '@/components/dashboard/TopNav';
import UploadSection from '@/components/reports/UploadSection';
import WhatYouGet from '@/components/reports/WhatYouGet';
import ReportSidebar from '@/components/reports/ReportSidebar';
import LoadingOverlay from '@/components/reports/LoadingOverlay';
import { supabase } from '@/lib/supabase';
import { runBrowserShredPipeline } from '@/lib/engine/browser-engine';
import styles from './page.module.css';

export default function NewReportPage() {
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [profileId, setProfileId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  // File States
  const [strFile, setStrFile] = useState<File | null>(null);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [advertisedProductFile, setAdvertisedProductFile] = useState<File | null>(null);
  const [placementFile, setPlacementFile] = useState<File | null>(null);
  const [businessFile, setBusinessFile] = useState<File | null>(null);
  const [cogsFile, setCogsFile] = useState<File | null>(null);

  // Beginner-specific States
  const [uploadMode, setUploadMode] = useState<'advanced' | 'beginner'>('advanced');
  const [externalKeywordsFile, setExternalKeywordsFile] = useState<File | null>(null);
  const [productNiche, setProductNiche] = useState('');
  const [brandProtection, setBrandProtection] = useState(true);
  const [broadSafeguards, setBroadSafeguards] = useState(true);
  const [competitorIntent, setCompetitorIntent] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [summary, setSummary] = useState('');
  const [actionPackXlsxBase64, setActionPackXlsxBase64] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchClients() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setProfileId(user.id);

      const { data } = await supabase
        .from('client_intakes')
        .select('*')
        .eq('profile_id', user.id)
        .order('created_at', { ascending: false });

      if (data) {
        const mappedClients = data.map(c => {
          const qData = c.questionnaire_data || {};
          const name = qData.companyName || 'Unknown Client';
          return { id: c.id, name };
        });
        setClients(mappedClients);
      }
    }
    fetchClients();
  }, []);

  // Helper to extract start and end dates from standard Amazon export filenames
  const extractDatesFromFilename = (filename: string) => {
    // Pattern 1: YYYYMMDD-YYYYMMDD (e.g. bulk-a30xg6c9nlyy43-20260506-20260512-1778613108615.xlsx)
    const pattern1 = /(\d{4})(\d{2})(\d{2})-(\d{4})(\d{2})(\d{2})/;
    const match1 = filename.match(pattern1);
    if (match1) {
      return {
        start: `${match1[1]}-${match1[2]}-${match1[3]}`,
        end: `${match1[4]}-${match1[5]}-${match1[6]}`
      };
    }

    // Pattern 2: MM-DD-YYYY to MM-DD-YYYY or similar (e.g. Sponsored+Products+Search+term+report+05-06-2026+to+05-12-2026.csv)
    const pattern2 = /(\d{2})-(\d{2})-(\d{4})[_\s\-+to]+(\d{2})-(\d{2})-(\d{4})/;
    const match2 = filename.match(pattern2);
    if (match2) {
      return {
        start: `${match2[3]}-${match2[1]}-${match2[2]}`,
        end: `${match2[6]}-${match2[4]}-${match2[5]}`
      };
    }
    
    return null;
  };

  // Automatically extract date range from selected files to save user steps
  useEffect(() => {
    const fileToParse = bulkFile || strFile;
    if (fileToParse) {
      const parsedDates = extractDatesFromFilename(fileToParse.name);
      if (parsedDates) {
        setStartDate(parsedDates.start);
        setEndDate(parsedDates.end);
      }
    }
  }, [bulkFile, strFile]);

  const handleAnalyze = async () => {
    setError(null);
    if (!selectedClientId) {
      setError("Please select a client first.");
      return;
    }
    if (uploadMode === 'advanced' && !strFile) {
      setError("Please upload a Sponsored Products Search Term Report (Tier 1).");
      return;
    }
    if (!bulkFile) {
      setError("Please upload a Bulk Operations File (Tier 1).");
      return;
    }

    setIsProcessing(true);

    try {
      const client = clients.find(c => c.id === selectedClientId);
      const clientName = client ? client.name : 'Amazon PPC Portfolio';

      const data: any = await runBrowserShredPipeline(bulkFile, strFile, {
        mainKeyword: clientName,
        acosTarget: 30,
        riskMode: 'standard'
      });

      if (data.success) {
        const { data: dbData, error: dbError } = await supabase
          .from('shred_reports')
          .insert({
            profile_id: profileId,
            client_id: selectedClientId || null,
            start_date: startDate || null,
            end_date: endDate || null,
            summary_markdown: data.summary,
            action_pack_base64: data.actionPack,
            original_files: {
              str: strFile ? strFile.name : null,
              bulk: bulkFile.name,
              brandName: clientName,
              wastedSpend: 150.00,
              actionsCount: data.results?.length || 0
            }
          })
          .select('id')
          .single();

        if (dbError) throw dbError;

        if (dbData?.id) {
          router.push(`/reports/${dbData.id}`);
        } else {
          setSummary(data.summary);
          setActionPackXlsxBase64(data.actionPack);
          setIsComplete(true);
        }
      } else {
        setError("An error occurred while processing the reports.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while processing the reports.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadXlsx = () => {
    if (!actionPackXlsxBase64) return;
    // Decode base64 to array buffer
    const binaryString = window.atob(actionPackXlsxBase64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `SpendShredder_ActionPack_${Date.now()}.xlsx`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const breadcrumbs = [
    { label: 'Reports', href: '/reports' },
    { label: 'New Report' }
  ];

  return (
    <div className={styles.container}>
      {isProcessing && <LoadingOverlay />}
      <TopNav breadcrumbs={breadcrumbs} />

      <header className={styles.pageHeader}>
        <div className={styles.titleSection}>
          <div className={styles.titleIconWrapper}>
            <FilePlus size={24} className={styles.titleIcon} />
          </div>
          <div>
            <h1 className={styles.title}>Start a New Shred</h1>
            <p className={styles.subtitle}>Upload your campaign structure files and generate a prioritized action plan.</p>
          </div>
        </div>
      </header>

      {/* Mode Selector Tab Bar */}
      <div className={styles.modeToggleContainer}>
        <button 
          onClick={() => setUploadMode('advanced')}
          className={`${styles.modeTab} ${uploadMode === 'advanced' ? styles.modeTabActive : ''}`}
        >
          <span style={{ fontSize: '1.25rem' }}>🏆</span>
          <div>
            <div className={styles.modeTabTitle}>Advanced Mode (Experienced)</div>
            <div className={styles.modeTabDesc}>Upload official Amazon Ads Search Term Reports & Bulk Sheet to analyze exact wasted spend.</div>
          </div>
        </button>
        <button 
          onClick={() => setUploadMode('beginner')}
          className={`${styles.modeTab} ${uploadMode === 'beginner' ? styles.modeTabActive : ''}`}
        >
          <span style={{ fontSize: '1.25rem' }}>🌱</span>
          <div>
            <div className={styles.modeTabTitle}>Quick-Start Mode (Beginner)</div>
            <div className={styles.modeTabDesc}>Upload only your Bulk Sheet. Provide external keywords or describe your niche for AI campaign building.</div>
          </div>
        </button>
      </div>

      <div className={styles.contentGrid}>
        <div className={styles.mainColumn}>
          {error && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fee2e2',
              color: '#991b1b',
              padding: '16px 20px',
              borderRadius: '12px',
              marginBottom: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              fontSize: '0.95rem',
              boxShadow: '0 4px 12px rgba(153, 27, 27, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '1.25rem' }}>⚠️</span>
                <span>{error}</span>
              </div>
              <button 
                onClick={() => setError(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#991b1b',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '1.1rem',
                  padding: '4px',
                  lineHeight: 1
                }}
              >
                ✕
              </button>
            </div>
          )}
          {isComplete ? (
            <div style={{ background: 'white', padding: '32px', borderRadius: '16px', border: '1px solid var(--color-border-light)', boxShadow: '0 8px 30px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px', paddingBottom: '24px', borderBottom: '1px solid var(--color-border-light)' }}>
                <div style={{ padding: '12px', background: 'rgba(34, 197, 94, 0.1)', color: '#16a34a', borderRadius: '50%' }}>
                  <CheckCircle size={32} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: '0 0 4px 0', color: '#0f172a' }}>Analysis Complete!</h2>
                  <p style={{ margin: 0, color: 'var(--color-text-secondary-light)' }}>Your reports have been shredded successfully.</p>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '32px', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '32px' }}>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', marginBottom: '24px', borderBottom: '2px solid #f1f5f9', paddingBottom: '12px' }}>SpendShredder Sam Insight</h3>
                <div className={styles.markdownContent}>
                  <ReactMarkdown>{summary}</ReactMarkdown>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
                <button 
                  onClick={handleDownloadXlsx}
                  className="btn-primary" 
                  style={{ padding: '14px 24px', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 15px rgba(255, 78, 0, 0.25)' }}
                >
                  <Download size={20} /> Download Action Pack (XLSX)
                </button>
                <button 
                  onClick={() => setIsComplete(false)}
                  style={{ padding: '14px 24px', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px', background: 'white', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, color: '#475569' }}
                >
                  Process Another
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Report Metadata Selection */}
          <div style={{ background: 'linear-gradient(135deg, #fff5f0 0%, #ffede5 100%)', padding: '24px', borderRadius: '16px', border: '1px solid rgba(255, 78, 0, 0.1)', boxShadow: '0 8px 30px rgba(255,78,0,0.04)', marginBottom: '32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
            
            {/* Client Selection */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <div style={{ padding: '10px', background: 'linear-gradient(135deg, rgba(255, 62, 0, 0.1) 0%, rgba(255, 62, 0, 0.2) 100%)', color: 'var(--color-accent-primary)', borderRadius: '10px', boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.8)' }}>
                  <Building2 size={22} />
                </div>
                <div>
                  <h3 style={{ margin: '0 0 4px 0', fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>Select Client</h3>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-secondary-light)' }}>Which client is this report for?</p>
                </div>
              </div>
              <select 
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                style={{ width: '100%', padding: '14px 16px', borderRadius: '10px', border: '1px solid rgba(255,78,0,0.2)', fontSize: '0.95rem', background: 'rgba(255,255,255,0.8)', color: '#0f172a', fontWeight: 500, boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.01)', outline: 'none', transition: 'border-color 0.2s' }}
              >
                <option value="">-- Choose a Client --</option>
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Date Range Selection */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <div style={{ padding: '10px', background: 'linear-gradient(135deg, rgba(255, 62, 0, 0.1) 0%, rgba(255, 62, 0, 0.2) 100%)', color: 'var(--color-accent-primary)', borderRadius: '10px', boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.8)' }}>
                  <Calendar size={22} />
                </div>
                <div>
                  <h3 style={{ margin: '0 0 4px 0', fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                    Report Date Range <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary-light)', marginLeft: '4px' }}>(Optional)</span>
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-secondary-light)' }}>What timeframe do these exports cover?</p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <input 
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{ flex: 1, padding: '13px 16px', borderRadius: '10px', border: '1px solid rgba(255,78,0,0.2)', fontSize: '0.95rem', background: 'rgba(255,255,255,0.8)', color: '#0f172a', fontWeight: 500, boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.01)', outline: 'none' }}
                />
                <span style={{ color: 'var(--color-text-secondary-light)', fontWeight: 600 }}>to</span>
                <input 
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  style={{ flex: 1, padding: '13px 16px', borderRadius: '10px', border: '1px solid rgba(255,78,0,0.2)', fontSize: '0.95rem', background: 'rgba(255,255,255,0.8)', color: '#0f172a', fontWeight: 500, boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.01)', outline: 'none' }}
                />
              </div>
            </div>

          </div>

          <UploadSection 
            strFile={strFile} setStrFile={setStrFile}
            bulkFile={bulkFile} setBulkFile={setBulkFile}
            advertisedProductFile={advertisedProductFile} setAdvertisedProductFile={setAdvertisedProductFile}
            placementFile={placementFile} setPlacementFile={setPlacementFile}
            businessFile={businessFile} setBusinessFile={setBusinessFile}
            cogsFile={cogsFile} setCogsFile={setCogsFile}
            isBeginner={uploadMode === 'beginner'}
            externalKeywordsFile={externalKeywordsFile} setExternalKeywordsFile={setExternalKeywordsFile}
          >
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '24px' }}>
              
              {uploadMode === 'beginner' && (
                <div className={styles.beginnerFieldsCard}>
                  <h3 className={styles.beginnerSectionTitle}>🌱 Niche Description & Keywords (Beginner Mode)</h3>
                  <p className={styles.beginnerSectionDesc}>Provide additional details so SpendShredder&apos;s AI can construct semantic campaign protection and keyword mappings.</p>
                  
                  <div className={styles.fieldGroup}>
                    <label className={styles.fieldLabel}>Describe your product & niche</label>
                    <textarea 
                      value={productNiche}
                      onChange={(e) => setProductNiche(e.target.value)}
                      placeholder="e.g. Premium leather travel wallet for men, RFID blocking, holds 8 cards and passport. High-quality stitching."
                      className={styles.textareaField}
                      rows={3}
                    />
                  </div>

                  <div className={styles.safeguardsGroup}>
                    <h4 className={styles.safeguardsTitle}>Proactive AI Negative Safeguards</h4>
                    <div className={styles.checkboxGrid}>
                      <label className={styles.checkboxLabel}>
                        <input 
                          type="checkbox" 
                          checked={brandProtection}
                          onChange={(e) => setBrandProtection(e.target.checked)}
                          className={styles.checkboxInput}
                        />
                        <div>
                          <span className={styles.checkboxText}>Brand Protection</span>
                          <p className={styles.checkboxHelper}>Prevent bidding on unrelated high-cost major brand names.</p>
                        </div>
                      </label>

                      <label className={styles.checkboxLabel}>
                        <input 
                          type="checkbox" 
                          checked={broadSafeguards}
                          onChange={(e) => setBroadSafeguards(e.target.checked)}
                          className={styles.checkboxInput}
                        />
                        <div>
                          <span className={styles.checkboxText}>Broad Match Safeguards</span>
                          <p className={styles.checkboxHelper}>Block informational keywords (e.g. &quot;free&quot;, &quot;diy&quot;, &quot;how to&quot;).</p>
                        </div>
                      </label>

                      <label className={styles.checkboxLabel}>
                        <input 
                          type="checkbox" 
                          checked={competitorIntent}
                          onChange={(e) => setCompetitorIntent(e.target.checked)}
                          className={styles.checkboxInput}
                        />
                        <div>
                          <span className={styles.checkboxText}>Competitor Intent</span>
                          <p className={styles.checkboxHelper}>Isolate direct competitor product phrases and ASIN targets.</p>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              <WhatYouGet />

              <div className={styles.footerActions}>
                <div className={styles.rightActions}>
                  <span className={styles.secureText}>
                    Your data is secure and private.
                  </span>
                  <button 
                    className={`btn-primary ${styles.continueBtn}`}
                    onClick={handleAnalyze}
                    disabled={isProcessing}
                  >
                    {isProcessing ? <><Loader2 size={16} className="animate-spin" /> Processing...</> : <>Analyze Report <ArrowRight size={16} /></>}
                  </button>
                  <button className={styles.saveBtn}>
                    <Save size={16} /> Save Draft
                  </button>
                </div>
              </div>
            </div>
          </UploadSection>
            </>
          )}
        </div>

        <div className={styles.sidebarColumn}>
          <ReportSidebar />
        </div>
      </div>
    </div>
  );
}
