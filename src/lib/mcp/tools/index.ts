/**
 * Centrally registers and exports all Model Context Protocol (MCP) tools and handlers.
 */
import { listReportsTool, handleListReports } from './list-reports';
import { getReportTool, handleGetReport } from './get-report';
import { createClientTool, handleCreateClient } from './create-client';
import { runShredTool, handleRunShred } from './run-shred';
import { runLocalShredTool, handleRunLocalShred } from './run-local-shred';

/**
 * List of registered MCP tools definitions.
 */
export const TOOLS = [
  listReportsTool,
  getReportTool,
  createClientTool,
  runShredTool,
  runLocalShredTool,
];

/**
 * Maps a tool name to its handler function.
 *
 * @param name - The name of the tool to look up.
 * @returns The handler function, or undefined if not found.
 */
export function getToolHandler(name: string) {
  switch (name) {
    case 'list_reports':
      return handleListReports;
    case 'get_report':
      return handleGetReport;
    case 'create_client':
      return handleCreateClient;
    case 'run_shred':
      return handleRunShred;
    case 'run_local_shred':
      return handleRunLocalShred;
    default:
      return undefined;
  }
}
export {
  listReportsTool,
  handleListReports,
  getReportTool,
  handleGetReport,
  createClientTool,
  handleCreateClient,
  runShredTool,
  handleRunShred,
  runLocalShredTool,
  handleRunLocalShred,
};
