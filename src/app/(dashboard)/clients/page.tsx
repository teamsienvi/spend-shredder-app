'use client';

import { useState, useEffect } from 'react';
import { Plus, Users, Search, Building2, Globe } from 'lucide-react';
import ClientWizardModal from '@/components/dashboard/ClientWizardModal';
import { supabase } from '@/lib/supabase';
import styles from './clients.module.css';

export default function ClientsDashboard() {
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchClients = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profileData } = await supabase.from('profiles').select('company_name').eq('id', user.id).single();
      
      const { data, error } = await supabase
        .from('client_intakes')
        .select('*')
        .eq('profile_id', user.id)
        .order('created_at', { ascending: false });

      if (data) {
        const mappedClients = data.map((c, i) => {
          const qData = c.questionnaire_data || {};
          const name = qData.companyName || (i === 0 ? profileData?.company_name : 'Unknown Client');
          return {
            ...c,
            companyName: name,
            industry: qData.industry || 'Unspecified Industry'
          };
        });
        setClients(mappedClients);
      }
    } catch (err) {
      console.error('Error fetching clients:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleClose = () => {
    setIsWizardOpen(false);
    setEditingClient(null);
    fetchClients();
  };

  const openNewClient = () => {
    setEditingClient(null);
    setIsWizardOpen(true);
  };

  const openEditClient = (client: any) => {
    setEditingClient(client);
    setIsWizardOpen(true);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Clients</h1>
          <p className={styles.subtitle}>Manage your agency clients and their Amazon connections.</p>
        </div>
        <button onClick={openNewClient} className={`btn-primary ${styles.addBtn}`}>
          <Plus size={18} /> Add New Client
        </button>
      </div>

      <div className={styles.filters}>
        <div className={styles.searchBox}>
          <Search size={18} className={styles.searchIcon} />
          <input type="text" placeholder="Search clients..." className={styles.searchInput} />
        </div>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '60px', color: 'var(--color-text-secondary-light)' }}>
          Loading clients...
        </div>
      ) : clients.length === 0 ? (
        <div className={styles.emptyState}>
          <div className={styles.emptyIconWrapper}>
            <Users size={32} className={styles.emptyIcon} />
          </div>
          <h3 className={styles.emptyTitle}>No clients yet</h3>
          <p className={styles.emptyDesc}>Get started by adding your first client to analyze their ad spend.</p>
          <button onClick={openNewClient} className={`btn-primary ${styles.emptyBtn}`}>
            <Plus size={18} /> Add New Client
          </button>
        </div>
      ) : (
        <div className={styles.clientGrid}>
          {clients.map((client) => (
            <div key={client.id} className={styles.clientCard}>
              <div className={styles.clientHeader}>
                <div className={styles.clientAvatar}>
                  {client.companyName ? client.companyName.charAt(0).toUpperCase() : 'C'}
                </div>
                <div className={styles.clientInfo}>
                  <h3>{client.companyName}</h3>
                  <p>{client.industry}</p>
                </div>
              </div>
              <div className={styles.clientStats}>
                <div className={styles.statItem}>
                  <span className={styles.statLabel}>Marketplaces</span>
                  <span className={styles.statValue}>
                    {client.selected_marketplaces?.map((m: string) => m.toUpperCase()).join(', ') || 'N/A'}
                  </span>
                </div>
                <div className={styles.statItem}>
                  <span className={styles.statLabel}>Currency</span>
                  <span className={styles.statValue}>{client.default_currency || 'USD'}</span>
                </div>
              </div>
              <button className={styles.viewBtn} onClick={() => openEditClient(client)}>
                View / Edit Client
              </button>
            </div>
          ))}
        </div>
      )}

      {isWizardOpen && (
        <ClientWizardModal isOpen={isWizardOpen} onClose={handleClose} initialData={editingClient} />
      )}
    </div>
  );
}
