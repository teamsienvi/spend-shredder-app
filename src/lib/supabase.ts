// Clean mock Supabase client that manages data locally in localStorage
// Intercepts database calls so client-side components operate seamlessly without database config.

export const supabase: any = {
  auth: {
    getUser: async () => ({ data: { user: { id: 'local-wizard' } }, error: null }),
    getSession: async () => ({
      data: {
        session: {
          access_token: 'local-token',
          user: { id: 'local-wizard' }
        }
      },
      error: null
    }),
    signOut: async () => ({ error: null })
  },
  from: (table: string) => {
    const chain: any = {
      eqField: '',
      eqValue: null,
      orderField: '',
      orderOpts: null,
      insertValues: null,

      select: (fields: string) => {
        return chain;
      },
      insert: (values: any) => {
        chain.insertValues = values;
        return chain;
      },
      eq: (col: string, val: any) => {
        chain.eqField = col;
        chain.eqValue = val;
        return chain;
      },
      order: (col: string, opts: any) => {
        chain.orderField = col;
        chain.orderOpts = opts;
        return chain;
      },
      single: async () => {
        if (table === 'shred_reports') {
          const reports = JSON.parse(localStorage.getItem('shred_reports') || '[]');
          const report = reports.find((r: any) => String(r.id) === String(chain.eqValue));
          return { data: report || null, error: report ? null : new Error('Report not found') };
        }
        if (table === 'client_intakes') {
          return { data: { id: 'client-1', questionnaire_data: { companyName: 'Sienvi Concepts' } }, error: null };
        }
        return { data: null, error: null };
      },
      // Make it a standard Promise-thenable to support direct await calls
      then: async (onfulfilled: any) => {
        try {
          if (chain.insertValues) {
            // Handle table inserts
            if (table === 'shred_reports') {
              const reports = JSON.parse(localStorage.getItem('shred_reports') || '[]');
              const newReport = {
                id: Date.now().toString(),
                created_at: new Date().toISOString(),
                ...chain.insertValues
              };
              reports.push(newReport);
              localStorage.setItem('shred_reports', JSON.stringify(reports));
              onfulfilled({ data: [newReport], error: null });
              return;
            }
          }

          if (table === 'client_intakes') {
            const mockClients = [
              { id: 'client-1', questionnaire_data: { companyName: 'Sienvi Concepts' } },
              { id: 'client-2', questionnaire_data: { companyName: 'Nomad Apparel' } },
              { id: 'client-3', questionnaire_data: { companyName: 'Elite Supplements' } }
            ];
            onfulfilled({ data: mockClients, error: null });
            return;
          }

          if (table === 'shred_reports') {
            let reports = JSON.parse(localStorage.getItem('shred_reports') || '[]');
            if (chain.orderField === 'created_at') {
              reports.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
            }
            onfulfilled({ data: reports, error: null });
            return;
          }

          onfulfilled({ data: [], error: null });
        } catch (err) {
          onfulfilled({ data: null, error: err });
        }
      }
    };
    return chain;
  }
};
