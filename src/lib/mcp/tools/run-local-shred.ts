/**
 * MCP Tool handler: run_local_shred
 *
 * Runs deterministic rule-based analysis on Search Term report CSV contents.
 * No AI model calls, executes locally and returns instantly.
 */
import { processReport, ShredderConfig } from '@/lib/engine/shredder';

export const runLocalShredTool = {
  name: 'run_local_shred',
  description: 'Execute instant, local, deterministic rule-based Search Term report analysis. Negates bleeders, raises bids on winners, and decreases bids on underperforming keywords without using AI.',
  inputSchema: {
    type: 'object',
    properties: {
      csvContent: { type: 'string', description: 'Raw CSV text contents of the Amazon search term report' },
      targetAcos: { type: 'number', default: 30, description: 'Target ACOS percentage (e.g. 30 for 30%)' },
      mainKeyword: { type: 'string', default: '', description: 'Main target product keyword descriptor' },
      riskMode: { type: 'string', enum: ['conservative', 'standard', 'aggressive'], default: 'standard', description: 'Rules aggressiveness tier' },
    },
    required: ['csvContent', 'targetAcos'],
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function handleRunLocalShred(args: any, _profileId: string) {
  const { csvContent, targetAcos, mainKeyword = '', riskMode = 'standard' } = args;

  if (!csvContent) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'csvContent parameter is required.' }],
    };
  }

  if (typeof targetAcos !== 'number') {
    return {
      isError: true,
      content: [{ type: 'text', text: 'targetAcos parameter must be a valid number.' }],
    };
  }

  try {
    const config: ShredderConfig = {
      targetAcos,
      mainKeyword,
      riskMode,
    };

    console.log('[MCP run_local_shred] Executing rule-based analysis...');
    const result = processReport(csvContent, config);

    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('[MCP run_local_shred] Rule engine execution exception:', err);
    return {
      isError: true,
      content: [{ type: 'text', text: `Local rules engine execution failed: ${errMsg}` }],
    };
  }
}
