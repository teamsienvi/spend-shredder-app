/**
 * MCP Tool handler: create_client
 *
 * Creates a new client intake profile with questionnaire data in the database.
 */
import { createClient } from '@supabase/supabase-js';

export const createClientTool = {
  name: 'create_client',
  description: 'Create a new client intake strategy profile containing business details and campaign goal questionnaire answers (q1 to q28).',
  inputSchema: {
    type: 'object',
    properties: {
      companyName: { type: 'string', description: 'Name of the company or brand' },
      industry: { type: 'string', description: 'Niche/industry of the brand' },
      contactName: { type: 'string', description: 'Primary contact name for the brand' },
      website: { type: 'string', description: 'Website URL of the company' },
      marketplaces: {
        type: 'array',
        items: { type: 'string' },
        description: 'Marketplaces target list, e.g. ["us", "ca", "gb"]',
      },
      currency: { type: 'string', description: 'Default currency code, e.g. "USD", "EUR"' },
      questionnaireData: {
        type: 'object',
        description: 'Client strategy questionnaire answers mapping from chat conversation context.',
        properties: {
          q1: { type: 'string', description: 'What are your primary goals for this PPC account over the next 90 days?' },
          q2: { type: 'string', description: 'What is your target ACOS or break-even ACOS/margin?' },
          q3: { type: 'string', description: 'Which ASINs or product lines are high priority?' },
          q4: { type: 'string', description: 'What is your monthly ad budget range?' },
          q5: { type: 'string', description: 'Are there any inventory or restock constraints?' },
          q6: { type: 'string', description: 'List untouchable campaigns or terms that must not be paused/negated.' },
          q7: { type: 'string', description: 'Describe your product differentiation and ideal shopper.' },
          q8: { type: 'string', description: 'What are your top 3 value propositions?' },
          q9: { type: 'string', description: 'Provide proof of customer value (reviews, repeat rate).' },
          q10: { type: 'string', description: 'Who is this product NOT for?' },
          q11: { type: 'string', description: 'What are the top listing objections?' },
          q12: { type: 'string', description: 'What are the main refund/return reasons?' },
          q13: { type: 'string', description: 'Describe your main image visual strength.' },
          q14: { type: 'string', description: 'Assess listing title clarity.' },
          q15: { type: 'string', description: 'Assess bullet points / A+ content.' },
          q16: { type: 'string', description: 'Star rating and review count compared to competitors.' },
          q17: { type: 'string', description: 'Price positioning vs top competitors.' },
          q18: { type: 'string', description: 'Clarity of pack size and quantity options.' },
          q19: { type: 'string', description: 'Any conversion rate blockages observed?' },
          q20: { type: 'string', description: 'List top direct competitors.' },
          q21: { type: 'string', description: 'List high priority target keywords.' },
          q22: { type: 'string', description: 'List known bleeders or exclusion terms.' },
          q23: { type: 'string', description: 'Mention any seasonal peaks or promo periods.' },
          q24: { type: 'string', description: 'What has worked or failed in PPC in the past?' },
          q25: { type: 'string', description: 'Provide stock status and shipping model (FBA vs FBM).' },
          q26: { type: 'string', description: 'Any regulatory compliance/claim restrictions?' },
          q27: { type: 'string', description: 'What creative assets are approved for advertising?' },
          q28: { type: 'string', description: 'Who is the final authority for approving changes?' },
        },
      },
    },
    required: ['companyName'],
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function handleCreateClient(args: any, profileId: string) {
  const { companyName, industry, contactName, website, marketplaces, currency, questionnaireData } = args;

  if (!companyName) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'companyName parameter is required.' }],
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Build questionnaire_data structure to save in DB JSONB field
  const strategyData = {
    companyName,
    industry: industry || '',
    contactName: contactName || '',
    website: website || '',
    ...(questionnaireData || {}),
  };

  const insertPayload = {
    profile_id: profileId,
    questionnaire_data: strategyData,
    selected_marketplaces: marketplaces || ['us'],
    default_currency: currency || 'USD',
  };

  const { data, error } = await supabase
    .from('client_intakes')
    .insert(insertPayload)
    .select('id')
    .single();

  if (error) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Failed to create client profile: ${error.message}` }],
    };
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(
          {
            success: true,
            clientId: data.id,
            message: `Successfully created client intake profile for: ${companyName}`,
          },
          null,
          2
        ),
      },
    ],
  };
}
