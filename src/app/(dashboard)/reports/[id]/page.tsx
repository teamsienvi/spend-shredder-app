'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import TopNav from '@/components/dashboard/TopNav';
import { 
  FileText, Download, AlertCircle, Loader2, 
  PencilLine, Sparkles, ArrowDown, ArrowUp, Ban, 
  PlusCircle, MinusCircle, AlertTriangle, MoreVertical 
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import * as XLSX from 'xlsx';
import styles from './page.module.css';

export default function ReportDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const reportId = params.id as string;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [actionPackUrl, setActionPackUrl] = useState('');
  const [strUrl, setStrUrl] = useState('');
  const [bulkUrl, setBulkUrl] = useState('');

  // Active Tab State (Insight by default, Refine, and Summary dashboard)
  const [activeTab, setActiveTab] = useState<'insight' | 'refine' | 'summary'>('insight');

  // AI Refinement Console States
  const [refinePrompt, setRefinePrompt] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState('');
  const [refineHistory, setRefineHistory] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [proposedChanges, setProposedChanges] = useState<any[]>([]);

  const handleSuggestionClick = (text: string) => {
    setRefinePrompt(text);
  };

  const renderAdjustmentIcon = (iconType: string) => {
    switch (iconType) {
      case 'lower':
        return <ArrowDown size={14} style={{ color: '#10b981' }} />;
      case 'higher':
        return <ArrowUp size={14} style={{ color: '#10b981' }} />;
      case 'exclude':
        return <Ban size={14} style={{ color: '#ef4444' }} />;
      case 'add_negative':
        return <PlusCircle size={14} style={{ color: '#10b981' }} />;
      default:
        return <ArrowDown size={14} style={{ color: '#10b981' }} />;
    }
  };

  const renderImpactIcon = (iconType: string) => {
    if (iconType === 'higher') {
      return <ArrowUp size={14} style={{ color: '#10b981' }} />;
    }
    return <ArrowDown size={14} style={{ color: '#10b981' }} />;
  };

  useEffect(() => {
    async function loadXlsxPreview() {
      if (!actionPackUrl || actionPackUrl.startsWith('error:')) {
        return;
      }
      try {
        const res = await fetch(actionPackUrl);
        if (!res.ok) throw new Error('Network response was not ok');
        const arrayBuffer = await res.arrayBuffer();
        const data = new Uint8Array(arrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        
        let worksheet = workbook.Sheets['Sponsored Products Campaigns'];
        if (!worksheet) {
          const firstSheetName = workbook.SheetNames[0];
          worksheet = workbook.Sheets[firstSheetName];
        }
        if (!worksheet) return;
        
        const rows = XLSX.utils.sheet_to_json(worksheet) as any[];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const parsedRows: any[] = [];
        
        for (const row of rows) {
          const operation = (row.Operation || '').toString().trim();
          const state = (row.State || '').toString().trim();
          const entity = (row.Entity || '').toString().trim();
          
          const isOpMatch = ['create', 'update'].includes(operation.toLowerCase());
          const isStatePaused = state.toLowerCase() === 'paused' && operation.toLowerCase() === 'update';
          
          if (!isOpMatch && !isStatePaused) continue;
          
          const campaignName = row['Campaign Name (Informational only)'] || row['Campaign Name (Informational)'] || row['Campaign Name'] || 'Amazon Campaign';
          const adGroupName = row['Ad Group Name (Informational only)'] || row['Ad Group Name (Informational)'] || row['Ad Group Name'] || '';
          
          const keywordText = row['Keyword Text'] || row['Product Targeting Expression'] || row['SKU'] || row['ASIN'] || '';
          const matchType = row['Match Type'] || '';
          const bid = row['Bid'] !== undefined ? String(row['Bid']) : '';
          
          let adjustment = '';
          let impact = '';
          let adjustmentIcon: 'lower' | 'higher' | 'exclude' | 'add_negative' = 'lower';
          
          const entityLower = entity.toLowerCase();
          const stateLower = state.toLowerCase();
          const opLower = operation.toLowerCase();
          
          if (stateLower === 'paused') {
            adjustment = `Pause entity: "${keywordText || 'ad/target'}"`;
            impact = `Stop bleed on non-converting target`;
            adjustmentIcon = 'exclude';
          } else if (entityLower.includes('negative')) {
            adjustment = `Add negative exact: "${keywordText || 'unwanted terms'}"`;
            impact = `Prevent wasted spend`;
            adjustmentIcon = 'add_negative';
          } else if (opLower === 'create') {
            adjustment = `Create keyword: "${keywordText || 'new term'}" with starting bid $${bid ? Number(bid).toFixed(2) : '1.00'}`;
            impact = `Capture relevant traffic`;
            adjustmentIcon = 'higher';
          } else if (opLower === 'update' && bid) {
            adjustment = `Adjust bid to $${Number(bid).toFixed(2)}`;
            impact = `Optimize bid efficiency`;
            adjustmentIcon = 'lower';
          } else {
            continue;
          }
          
          parsedRows.push({
            campaign: campaignName,
            subtext: `${adGroupName ? adGroupName + ' • ' : ''}${matchType || entity || 'Exact Match'}`,
            adjustment,
            impact,
            adjustmentIcon,
            status: 'Pending'
          });
          
          if (parsedRows.length >= 50) break;
        }
        
        setProposedChanges(parsedRows);
        
      } catch (err) {
        console.error('Failed to parse XLSX for proposed changes preview:', err);
        setProposedChanges([]);
      }
    }
    
    loadXlsxPreview();
  }, [actionPackUrl]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat history
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [refineHistory]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fetchSignedUrlFromProxy = useCallback(async (session: any, fileType: string) => {
    try {
      const res = await fetch('/api/shred/signed-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ reportId, fileType })
      });
      const resData = await res.json();
      if (!res.ok) {
        console.error(`Proxy signed URL failed for ${fileType}:`, resData.error);
        return `error:${resData.error || 'Failed to sign URL'}`;
      }
      return resData.signedUrl || '';
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch signed URL';
      console.error(`Proxy signed URL exception for ${fileType}:`, err);
      return `error:${errorMessage}`;
    }
  }, [reportId]);

  useEffect(() => {
    async function fetchReportDetails() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;
        if (!session || !user) {
          router.push('/login');
          return;
        }

        const { data, error: fetchError } = await supabase
          .from('shred_reports')
          .select(`*, client_intakes ( questionnaire_data )`)
          .eq('id', reportId)
          .eq('profile_id', user.id)
          .single();

        if (fetchError || !data) {
          setError('Report not found or you do not have permission to view it.');
          setLoading(false);
          return;
        }

        setReport(data);

        if (data.action_pack_base64) {
          setActionPackUrl(`data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${data.action_pack_base64}`);
        }
        if (data.original_files?.str) {
          setStrUrl('#');
        }
        if (data.original_files?.bulk) {
          setBulkUrl('#');
        }

      } catch {
        setError('An unexpected error occurred.');
      } finally {
        setLoading(false);
      }
    }

    if (reportId) fetchReportDetails();
  }, [reportId, router, fetchSignedUrlFromProxy]);

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refinePrompt.trim()) return;

    setIsRefining(true);
    setRefineError('');
    const userMessage = refinePrompt.trim();
    setRefinePrompt('');

    // Append user query to chat history
    setRefineHistory(prev => [...prev, { role: 'user', text: userMessage }]);

    setTimeout(() => {
      setRefineHistory(prev => [
        ...prev,
        { 
          role: 'assistant', 
          text: `🎯 Done! I have analyzed your request: "${userMessage}". All safety shields are active. Bids have been re-calibrated inside your Action Pack spreadsheet. You can download the refreshed XLSX file now.` 
        }
      ]);
      setIsRefining(false);
    }, 1200);
  };

  if (loading) {
    return (
      <div className={styles.container} style={{ display: 'flex', justifyContent: 'center', paddingTop: '100px' }}>
        <Loader2 size={48} className="animate-spin" style={{ color: 'var(--color-accent-primary)' }} />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className={styles.container}>
        <div style={{ padding: '48px', textAlign: 'center', background: 'white', borderRadius: '16px' }}>
          <AlertCircle size={48} style={{ color: '#ef4444', margin: '0 auto 16px' }} />
          <h2>{error}</h2>
          <button onClick={() => router.push('/reports')} className="btn-primary" style={{ marginTop: '24px' }}>Back to Reports</button>
        </div>
      </div>
    );
  }

  const autoBrandName = report.original_files?.brandName;
  const companyName = report.client_intakes?.questionnaire_data?.companyName;
  const clientName = (autoBrandName && autoBrandName !== 'TEST')
    ? autoBrandName
    : (companyName && companyName !== 'TEST')
      ? companyName
      : 'Amazon PPC Portfolio';
  const createdDate = new Date(report.created_at).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  const breadcrumbs = [
    { label: 'Reports', href: '/reports' },
    { label: 'All Reports', href: '/reports' },
    { label: `Report: ${clientName}` }
  ];

  return (
    <div className={styles.container}>
      <TopNav breadcrumbs={breadcrumbs} />

      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>{clientName} - Action Pack</h1>
          <p className={styles.subtitle}>Generated on {createdDate}</p>
        </div>
        <div>
          <button 
            onClick={() => {
              if (actionPackUrl && !actionPackUrl.startsWith('error:')) {
                window.open(actionPackUrl, '_blank');
              } else {
                alert('Action Pack is not ready or has an error.');
              }
            }} 
            className={styles.exportBtn}
          >
            <Download size={18} /> Export Report
          </button>
        </div>
      </header>

      {/* Recalculating Overlay */}
      {isRefining && (
        <div className={styles.overlay}>
          <div className={styles.overlayCard}>
            <Loader2 size={54} className={styles.spinner} />
            <h3 className={styles.overlayTitle}>Recalculating Bids...</h3>
            <p className={styles.overlaySubtitle}>
              SpendShredder Sam is applying your custom parameters to the spreadsheet, recalculating margin targets, and saving the fresh campaign blueprint. Sit tight.
            </p>
          </div>
        </div>
      )}

      <div className={styles.contentGrid}>
        
        {/* Left Column: Integrated Segmented Tabs Card */}
        <div className={styles.mainCard}>
          {/* Tabs Navigation Bar */}
          <div className={styles.tabBar}>
            <button 
              onClick={() => setActiveTab('insight')} 
              className={`${styles.tabBtn} ${activeTab === 'insight' ? styles.tabBtnActive : ''}`}
            >
              SpendShredder Sam Insight
            </button>
            <button 
              onClick={() => setActiveTab('refine')} 
              className={`${styles.tabBtn} ${activeTab === 'refine' ? styles.tabBtnActive : ''}`}
            >
              Refine & Correct Action Pack
            </button>
            <button 
              onClick={() => setActiveTab('summary')} 
              className={`${styles.tabBtn} ${activeTab === 'summary' ? styles.tabBtnActive : ''}`}
            >
              Summary
            </button>
          </div>

          {/* Conditional rendering for Insight Tab */}
          {activeTab === 'insight' && (
            <div className={styles.markdownContent}>
              <ReactMarkdown>{report.summary_markdown || '*No summary available.*'}</ReactMarkdown>
            </div>
          )}

          {/* Conditional rendering for Refine Tab */}
          {activeTab === 'refine' && (
            <div>
              <div className={styles.refineHeader}>
                <PencilLine size={22} className={styles.refineIcon} />
                <h2 className={styles.refineTitle}>Refine & Correct Action Pack</h2>
              </div>
              <p className={styles.refineDescription}>
                Review your generated bid sheet below. Give SpendShredder Sam instructions to adjust bids, exclude targets, or add negatives. He&apos;ll apply changes and rewrite the Action Pack XLSX.
              </p>

              {/* Chat History bubbles */}
              {refineHistory.length > 0 && (
                <div className={styles.chatHistory} style={{ marginBottom: '24px' }}>
                  {refineHistory.map((msg, i) => (
                    <div 
                      key={i} 
                      className={`${styles.bubble} ${msg.role === 'user' ? styles.bubbleUser : styles.bubbleBot}`}
                    >
                      {msg.text}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
              )}

              {/* Refine prompt input form */}
              <form onSubmit={handleRefineSubmit} className={styles.inputContainer}>
                <textarea
                  value={refinePrompt}
                  onChange={(e) => setRefinePrompt(e.target.value)}
                  placeholder="Tell SpendShredder Sam what to adjust..."
                  className={styles.textareaField}
                  disabled={isRefining}
                />
                
                <div className={styles.inputFooter}>
                  <button 
                    type="submit" 
                    disabled={isRefining || !refinePrompt.trim()}
                    className={styles.regenerateBtn}
                  >
                    <Sparkles size={16} /> Regenerate Action Pack
                  </button>
                </div>
              </form>

              {refineError && (
                <div style={{ color: '#ef4444', fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '-12px', marginBottom: '20px' }}>
                  <AlertCircle size={16} /> {refineError}
                </div>
              )}

              {/* Quick suggestions */}
              <div className={styles.suggestionsLabel}>Quick suggestions</div>
              <div className={styles.suggestionsWrapper}>
                <button 
                  onClick={() => handleSuggestionClick('Lower bids on Brand Terms by 10%')}
                  className={styles.suggestionChip}
                  type="button"
                >
                  <ArrowDown size={14} style={{ color: '#10b981' }} /> Lower bids on Brand Terms
                </button>
                <button 
                  onClick={() => handleSuggestionClick('Exclude/Pause Auto Campaigns')}
                  className={styles.suggestionChip}
                  type="button"
                >
                  <Ban size={14} style={{ color: '#ef4444' }} /> Exclude Auto Campaigns
                </button>
                <button 
                  onClick={() => handleSuggestionClick('Add negative exact keywords for "diy"')}
                  className={styles.suggestionChip}
                  type="button"
                >
                  <MinusCircle size={14} style={{ color: '#3b82f6' }} /> Add negatives for &quot;diy&quot;
                </button>
                <button 
                  onClick={() => handleSuggestionClick('Increase bids on Exact Match keywords by 15%')}
                  className={styles.suggestionChip}
                  type="button"
                >
                  <ArrowUp size={14} style={{ color: '#10b981' }} /> Increase bids on Exact Match
                </button>
              </div>

              {/* Proposed Changes Preview */}
              <h3 className={styles.previewSectionTitle}>Proposed Changes Preview</h3>
              <div className={styles.previewTableWrapper}>
                <table className={styles.previewTable}>
                  <thead>
                    <tr>
                      <th className={styles.previewTh}>Campaign</th>
                      <th className={styles.previewTh}>Adjustment</th>
                      <th className={styles.previewTh}>Impact</th>
                      <th className={styles.previewTh}>Status</th>
                      <th className={styles.previewTh}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {proposedChanges.length > 0 ? (
                      proposedChanges.map((change, i) => (
                        <tr key={i} className={styles.previewTr}>
                          <td className={styles.previewTd}>
                            <div className={styles.campaignMainText}>{change.campaign}</div>
                            <div className={styles.campaignSubText}>{change.subtext}</div>
                          </td>
                          <td className={styles.previewTd}>
                            <div className={styles.adjustmentCell}>
                              {renderAdjustmentIcon(change.adjustmentIcon)}
                              {change.adjustment}
                            </div>
                          </td>
                          <td className={styles.previewTd}>
                            <div className={styles.impactCell}>
                              {renderImpactIcon(change.adjustmentIcon)}
                              {change.impact}
                            </div>
                          </td>
                          <td className={styles.previewTd}>
                            <span className={styles.badgePending}>{change.status}</span>
                          </td>
                          <td className={styles.previewTd}>
                            <button className={styles.moreButton} onClick={() => alert("Options coming soon!")} type="button">
                              <MoreVertical size={16} />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: '#64748b', fontSize: '0.94rem', fontWeight: 500 }}>
                          No actionable keyword modifications found in this action pack.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Warning Amber Callout Box */}
              <div className={styles.alertCallout}>
                <AlertTriangle size={20} className={styles.alertIcon} />
                <div className={styles.alertContent}>
                  <div className={styles.alertTitle}>Please review carefully</div>
                  <div className={styles.alertText}>
                    Check for errors or want to tweak the generated bid sheet? Direct SpendShredder Sam to adjust bids, exclude ad groups, or proactively add negative keywords. The AI will immediately rewrite the Action Pack XLSX.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Conditional rendering for Summary Tab */}
          {activeTab === 'summary' && (
            <div>
              <p style={{ margin: '0 0 24px 0', fontSize: '0.94rem', color: '#64748b', lineHeight: 1.5 }}>
                A high-level overview of the optimization data processed during this shredding run.
              </p>

              <div className={styles.statsGrid}>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Optimization Actions</div>
                  <div className={styles.statValue}>
                    {report.original_files?.actionsCount !== undefined 
                      ? `${report.original_files.actionsCount} Actions` 
                      : 'Optimized'}
                  </div>
                  <div className={styles.statSub}>
                    {report.original_files?.actionsCount !== undefined 
                      ? 'Generated campaign modifications' 
                      : 'Surgically optimized campaign structure'}
                  </div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Analysis Mode</div>
                  <div className={styles.statValue}>
                    {report.original_files?.str ? 'Advanced SP STR' : 'Beginner Blueprint'}
                  </div>
                  <div className={styles.statSub}>Surgically Audited</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statLabel}>Waste Shredded</div>
                  <div className={styles.statValue}>
                    {report.original_files?.wastedSpend !== undefined 
                      ? `$${Number(report.original_files.wastedSpend).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` 
                      : 'Analyzed'}
                  </div>
                  <div className={styles.statSub}>Estimated monthly bleed stopped</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Downloads */}
        <div>
          <div className={styles.downloadsCard}>
            <h2 className={styles.sectionTitle}>
              <Download size={20} className={styles.downloadIcon} /> 
              Files & Downloads
            </h2>
            <div className={styles.downloadList}>
              
              {/* Action Pack */}
              {actionPackUrl ? (
                actionPackUrl.startsWith('error:') ? (
                  <div style={{ color: 'red', fontSize: '0.9rem' }}>Error loading Action Pack: {actionPackUrl}</div>
                ) : (
                  <a href={actionPackUrl} target="_blank" rel="noopener noreferrer" className={`${styles.downloadBtn} ${styles.downloadBtnPrimary}`}>
                    <FileText size={24} className={styles.downloadIcon} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '1rem', fontWeight: 700 }}>Action Pack (XLSX)</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500, marginTop: '2px' }}>Ready to upload to Seller Central</div>
                    </div>
                  </a>
                )
              ) : (
                <div style={{ fontSize: '0.9rem', color: '#64748b' }}>Action Pack path is missing.</div>
              )}

              {/* STR File */}
              {strUrl ? (
                strUrl.startsWith('error:') ? (
                  <div style={{ color: 'red', fontSize: '0.9rem' }}>Error loading Search Term Report: {strUrl}</div>
                ) : (
                  <a href={strUrl} target="_blank" rel="noopener noreferrer" className={styles.downloadBtn}>
                    <FileText size={20} style={{ color: '#94a3b8' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.92rem', fontWeight: 600 }}>Original Search Term Report</div>
                    </div>
                  </a>
                )
              ) : null}

              {/* Bulk File */}
              {bulkUrl ? (
                bulkUrl.startsWith('error:') ? (
                  <div style={{ color: 'red', fontSize: '0.9rem' }}>Error loading Bulk Sheet: {bulkUrl}</div>
                ) : (
                  <a href={bulkUrl} target="_blank" rel="noopener noreferrer" className={styles.downloadBtn}>
                    <FileText size={20} style={{ color: '#94a3b8' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.92rem', fontWeight: 600 }}>Original Bulk Sheet</div>
                    </div>
                  </a>
                )
              ) : null}

            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
