/**
 * Next.js App Router API Route Handler for the MCP Server.
 *
 * Implements the Model Context Protocol (MCP) using the SSE (Server-Sent Events)
 * transport mechanism. Connects AI agents directly to the Amazon Shredder engine.
 */
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { TOOLS, getToolHandler } from '@/lib/mcp/tools';
import { validateMcpRequest } from '@/lib/mcp/auth';

// Persistent in-memory cache for server and transport across requests in the process
let mcpServer: Server | null = null;
let transport: WebStandardStreamableHTTPServerTransport | null = null;

/**
 * Initializes the MCP server instance, registers tool schemas,
 * registers handlers, and binds the web-standard streaming transport.
 */
function initMcpServer() {
  if (!mcpServer) {
    console.log('[MCP Server] Initializing Server instance...');
    mcpServer = new Server(
      {
        name: 'amazon-shredder-mcp',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // List tools tool handler
    mcpServer.setRequestHandler(ListToolsRequestSchema, async () => {
      console.log('[MCP Server] Listing available tools...');
      return {
        tools: TOOLS,
      };
    });

    // Call tool handler
    mcpServer.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
      const { name, arguments: args } = request.params;
      console.log(`[MCP Server] Executing call_tool: "${name}"...`);

      const toolHandler = getToolHandler(name);
      if (!toolHandler) {
        throw new Error(`Requested tool "${name}" not found.`);
      }

      // Retrieve profile_id from authInfo attached during transport handling
      const profileId = extra?.authInfo?.extra?.profileId;
      if (!profileId || typeof profileId !== 'string') {
        throw new Error('Unauthorized: Access denied. Missing resolved profile context.');
      }

      try {
        const result = await toolHandler(args, profileId);
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          isError: true,
          content: [{ type: 'text', text: `Tool error: ${message}` }],
        };
      }
    });

    // Setup stateful transport using random UUID sessions and JSON responses for POST
    transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      enableJsonResponse: true,
    });

    // Connect protocol to transport
    mcpServer.connect(transport).catch((err) => {
      console.error('[MCP Server] Connection to transport failed:', err);
    });
  }

  return { mcpServer, transport: transport! };
}

/**
 * Resets the cached server and transport state.
 * Allows fresh client reconnect sessions without "Server already initialized" conflicts.
 */
function resetMcpServer() {
  if (transport) {
    try {
      transport.close().catch((err) => console.error('[MCP Server] Error closing transport:', err));
    } catch (err) {
      console.error('[MCP Server] Transport close exception:', err);
    }
  }
  mcpServer = null;
  transport = null;
}

/**
 * Returns CORS response headers to support web/browser MCP clients if needed.
 */
function getCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, DELETE',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, mcp-session-id, mcp-protocol-version',
  };
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: getCorsHeaders() });
}

export async function GET(req: NextRequest) {
  console.log('[MCP GET] Establishing SSE connection stream...');
  const session = await validateMcpRequest(req.headers);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Invalid or missing API key.' }, { status: 401, headers: getCorsHeaders() });
  }

  const { transport: activeTransport } = initMcpServer();

  const response = await activeTransport.handleRequest(req, {
    authInfo: {
      token: '',
      clientId: 'mcp-client',
      scopes: [],
      extra: { profileId: session.profileId },
    },
  });

  const mergedHeaders = new Headers(response.headers);
  Object.entries(getCorsHeaders()).forEach(([key, val]) => mergedHeaders.set(key, val));

  return new Response(response.body, {
    status: response.status,
    headers: mergedHeaders,
  });
}

export async function POST(req: NextRequest) {
  console.log('[MCP POST] Dispatching RPC message request...');
  const session = await validateMcpRequest(req.headers);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Invalid or missing API key.' }, { status: 401, headers: getCorsHeaders() });
  }

  // Detect and handle client session re-initialization
  try {
    const clone = req.clone();
    const rawMessage = await clone.json();
    const messages = Array.isArray(rawMessage) ? rawMessage : [rawMessage];
    const isInit = messages.some((m: any) => m.method === 'initialize');
    if (isInit) {
      console.log('[MCP Server] Initialize request detected. Resetting transport session...');
      resetMcpServer();
    }
  } catch (err) {
    // Ignore body parsing failures; transport will reject them properly
  }

  const { transport: activeTransport } = initMcpServer();

  const response = await activeTransport.handleRequest(req, {
    authInfo: {
      token: '',
      clientId: 'mcp-client',
      scopes: [],
      extra: { profileId: session.profileId },
    },
  });

  const mergedHeaders = new Headers(response.headers);
  Object.entries(getCorsHeaders()).forEach(([key, val]) => mergedHeaders.set(key, val));

  return new Response(response.body, {
    status: response.status,
    headers: mergedHeaders,
  });
}

export async function DELETE(req: NextRequest) {
  console.log('[MCP DELETE] Closing session connection...');
  const { transport: activeTransport } = initMcpServer();

  const response = await activeTransport.handleRequest(req);

  const mergedHeaders = new Headers(response.headers);
  Object.entries(getCorsHeaders()).forEach(([key, val]) => mergedHeaders.set(key, val));

  return new Response(response.body, {
    status: response.status,
    headers: mergedHeaders,
  });
}
