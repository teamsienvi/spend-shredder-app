'use client';

import { useState, useEffect } from 'react';
import { Search, ChevronDown, Bookmark, Download, MoreVertical, AlertTriangle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import styles from './AllReportsTable.module.css';

export default function AllReportsTable() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    async function fetchReports() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('shred_reports')
        .select(`
          id, start_date, end_date, status, created_at, original_files,
          client_intakes ( questionnaire_data )
        `)
        .eq('profile_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error("Failed to fetch reports:", error);
      }

      if (data) {
        const mapped = data.map(r => {
          const intake = Array.isArray(r.client_intakes) ? r.client_intakes[0] : r.client_intakes;
          const autoBrandName = r.original_files?.brandName;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const companyName = (intake as any)?.questionnaire_data?.companyName;
          const clientName = (autoBrandName && autoBrandName !== 'TEST')
            ? autoBrandName
            : (companyName && companyName !== 'TEST')
              ? companyName
              : 'Amazon PPC Portfolio';
          const dateStr = new Date(r.created_at).toLocaleDateString();
          const timeStr = new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          
          return {
            id: r.id,
            icon: 'SP',
            type: 'SpendShredder',
            channel: 'Amazon Ads',
            typeTag: 'Action Pack',
            typeTagSecondary: clientName,
            date: (r.start_date && r.end_date) ? `${r.start_date} to ${r.end_date}` : 'All Time',
            days: 'Date Range',
            status: r.status || 'Completed',
            statusDate: dateStr,
            insights: 'SpendShredder Sam Insight',
            impact: 'Action Pack Ready',
            actions: r.original_files?.actionsCount !== undefined ? `${r.original_files.actionsCount} Actions` : 'Optimized',
            waste: r.original_files?.wastedSpend !== undefined ? `$${Number(r.original_files.wastedSpend).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : 'Analyzed',
            updated: `${dateStr} ${timeStr}`,
            btnType: 'solid',
            actionBtn: 'Review'
          };
        });
        setReports(mapped);
      }
      setLoading(false);
    }
    fetchReports();
  }, []);

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to permanently delete this report?")) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          alert("Your session has expired. Please log in again.");
          return;
        }

        const res = await fetch('/api/shred/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ reportId: id })
        });

        const resData = await res.json();
        if (!res.ok) {
          throw new Error(resData.error || 'Failed to delete report.');
        }

        setReports(prev => prev.filter(r => r.id !== id));
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Deletion failed.';
        alert(`Failed to delete the report: ${errorMessage}`);
      }
    }
  };

  const filteredReports = reports.filter(r => {
    const matchesSearch = r.typeTagSecondary.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          r.status.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.ceil(filteredReports.length / itemsPerPage) || 1;
  const paginatedReports = filteredReports.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'Completed': return <span className={styles.badgeSuccess}>Completed</span>;
      case 'Processing': return <span className={styles.badgeProcessing}>Processing <Loader2 size={10} className={styles.spin} /></span>;
      case 'Draft': return <span className={styles.badgeDraft}>Draft</span>;
      case 'Failed': return <span className={styles.badgeError}>Failed <AlertTriangle size={10} /></span>;
      default: return <span>{status}</span>;
    }
  };

  const getActionButton = (type: string, label: string, id: string) => {
    let btnClass = styles.btnOutline;
    if (type === 'solid') btnClass = styles.btnSolid;
    else if (type === 'text') btnClass = styles.btnText;

    return (
      <Link href={`/reports/${id}`} className={btnClass} style={{ textDecoration: 'none' }}>
        {label} {type === 'outline_dropdown' && <ChevronDown size={14} style={{ marginLeft: '4px' }} />}
      </Link>
    );
  };

  return (
    <div className={styles.card}>
      {/* Filters Bar */}
      <div className={styles.filtersBar}>
        <div className={styles.searchContainer}>
          <Search size={16} className={styles.searchIcon} />
          <input 
            type="text" 
            placeholder="Search clients or status" 
            className={styles.searchInput}
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
          />
        </div>
        
        <div className={styles.filterGroup}>
          <select 
            className={styles.filterBtn} 
            value={statusFilter} 
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            style={{ WebkitAppearance: 'none', MozAppearance: 'none', appearance: 'none', background: 'transparent', outline: 'none' }}
          >
            <option value="All">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Processing">Processing</option>
            <option value="Failed">Failed</option>
          </select>
          <button className={styles.filterBtn} onClick={() => alert("Advanced filters coming soon!")}>Report Type <ChevronDown size={14} /></button>
          <button className={styles.filterBtn} onClick={() => alert("Advanced filters coming soon!")}>Date Range <ChevronDown size={14} /></button>
          <button className={styles.filterBtn} onClick={() => alert("Advanced filters coming soon!")}>Marketplace <ChevronDown size={14} /></button>
        </div>

        <div className={styles.actionGroup}>
          <button className={styles.savedFilterBtn} onClick={() => alert("Saved filters coming soon!")}><Bookmark size={14} /> Saved Filters</button>
          <button className={styles.exportBtn} onClick={() => alert("Export coming soon!")}><Download size={14} /> Export List</button>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '64px 24px', backgroundColor: 'white', borderRadius: '12px', border: '1px solid var(--color-border-light)' }}>
          <Loader2 size={32} className="animate-spin" style={{ color: 'var(--color-accent-primary)', margin: '0 auto 16px auto' }} />
          <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', color: 'var(--color-text-primary)' }}>Loading your reports...</h3>
        </div>
      ) : reports.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 24px', backgroundColor: 'white', borderRadius: '12px', border: '1px solid var(--color-border-light)' }}>
          <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', color: 'var(--color-text-primary)' }}>No reports generated yet</h3>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: '0.95rem' }}>Upload your first Amazon Search Term Report to uncover wasted ad spend.</p>
        </div>
      ) : (
        <>
          {/* Table */}
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>REPORT</th>
                  <th className={styles.th}>CHANNEL/TYPE</th>
                  <th className={styles.th}>DATE RANGE</th>
                  <th className={styles.th}>STATUS</th>
                  <th className={styles.th}>KEY INSIGHTS</th>
                  <th className={styles.th}>ACTIONS</th>
                  <th className={styles.th}>WASTED SPEND</th>
                  <th className={styles.th}>UPDATED</th>
                  <th className={styles.th}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {paginatedReports.length > 0 ? paginatedReports.map((r, i) => (
                  <tr key={r.id || i} className={styles.tr}>
                    <td className={styles.td}>
                      <div className={styles.reportCell}>
                        <div className={r.icon === 'SB' ? styles.sbIcon : styles.amzIcon}>{r.icon || 'a'}</div>
                        <div>
                          <div className={styles.primaryText}>{r.type}</div>
                          <div className={styles.secondaryText}>{r.channel}</div>
                        </div>
                      </div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.primaryText}>{r.typeTag}</div>
                      <div className={styles.secondaryText}>{r.typeTagSecondary}</div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.primaryText}>{r.date}</div>
                      <div className={styles.secondaryText}>{r.days}</div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.statusCell}>
                        {getStatusBadge(r.status)}
                        <div className={styles.secondaryText}>{r.statusDate}</div>
                      </div>
                    </td>
                    <td className={styles.td}>
                      <div className={r.status === 'Failed' ? styles.primaryTextError : styles.primaryText}>{r.insights}</div>
                      <div className={styles.secondaryText}>{r.impact}</div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.primaryTextCenter}>{r.actions}</div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.wasteText}>{r.waste}</div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.updatedText}>{r.updated.split(' ')[0]}</div>
                      <div className={styles.secondaryText}>{r.updated.split(' ').slice(1).join(' ')}</div>
                    </td>
                    <td className={styles.td}>
                      <div className={styles.actionsCell}>
                        {getActionButton(r.btnType, r.actionBtn, r.id)}
                        <button className={styles.moreBtn} onClick={() => handleDelete(r.id)} title="Delete Report"><MoreVertical size={16} /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                      No reports match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className={styles.pagination}>
            <div className={styles.pageInfo}>
              Showing {Math.min((currentPage - 1) * itemsPerPage + 1, filteredReports.length)}-{Math.min(currentPage * itemsPerPage, filteredReports.length)} of {filteredReports.length} reports
            </div>
            <div className={styles.pageControls}>
              <button 
                className={styles.pageBtn} 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                style={{ opacity: currentPage === 1 ? 0.5 : 1, cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
              >&lt;</button>
              
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button 
                  key={page}
                  className={`${styles.pageBtn} ${currentPage === page ? styles.pageActive : ''}`}
                  onClick={() => setCurrentPage(page)}
                >
                  {page}
                </button>
              ))}

              <button 
                className={styles.pageBtn}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                style={{ opacity: currentPage === totalPages ? 0.5 : 1, cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
              >&gt;</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
