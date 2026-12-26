import { TOOL_DEFINITIONS, dispatchTool } from './tools.js';
import { Env, JsonRpcRequest, JsonRpcResponse, TimeboxError } from './types.js';

const MCP_PROTOCOL_VERSION = '2025-03-26';

function formatMcpResponse(
  payload: JsonRpcResponse,
  wantsSse: boolean,
  corsHeaders: Record<string, string>,
  status = 200,
): Response {
  if (wantsSse) {
    const sseBody = `event: message\ndata: ${JSON.stringify(payload)}\n\n`;
    return new Response(sseBody, {
      status,
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache',
      },
    });
  }

  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

/**
 * Handles Streamable HTTP MCP requests at /mcp (compatible with Claude, Cursor, etc.).
 */
export async function handleMcpRequest(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  now: Date = new Date(),
): Promise<Response> {
  if (request.method === 'GET') {
    const accept = request.headers.get('Accept') ?? '';
    if (accept.includes('text/event-stream')) {
      const eventPayload = JSON.stringify({
        server: 'timebox-mcp',
        version: '1.0.0',
        protocolVersion: MCP_PROTOCOL_VERSION,
        transport: 'streamable-http',
      });
      return new Response(`event: endpoint\ndata: ${eventPayload}\n\n`, {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
        },
      });
    }
    return new Response(
      JSON.stringify({
        name: 'timebox-mcp',
        version: '1.0.0',
        protocolVersion: MCP_PROTOCOL_VERSION,
        transport: 'streamable-http',
        tools: TOOL_DEFINITIONS.map((t) => t.name),
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  if (request.method === 'DELETE') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const accept = request.headers.get('Accept') ?? '';
  const wantsSse = accept.includes('text/event-stream') && !accept.includes('application/json');

  let rpc: JsonRpcRequest;
  try {
    rpc = (await request.json()) as JsonRpcRequest;
  } catch {
    return formatMcpResponse(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON body.' },
      },
      wantsSse,
      corsHeaders,
      400,
    );
  }

  if (!rpc || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
    return formatMcpResponse(
      {
        jsonrpc: '2.0',
        id: rpc?.id ?? null,
        error: { code: -32600, message: 'Invalid Request: expected JSON-RPC 2.0 object with "method".' },
      },
      wantsSse,
      corsHeaders,
      400,
    );
  }

  // Notifications (no id) such as notifications/initialized return 202 Accepted
  if (rpc.id === undefined) {
    return new Response(null, { status: 202, headers: corsHeaders });
  }

  const id = rpc.id;

  switch (rpc.method) {
    case 'initialize':
      return formatMcpResponse(
        {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: {
              tools: {},
            },
            serverInfo: {
              name: 'timebox-mcp',
              version: '1.0.0',
            },
          },
        },
        wantsSse,
        corsHeaders,
      );

    case 'ping':
      return formatMcpResponse({ jsonrpc: '2.0', id, result: {} }, wantsSse, corsHeaders);

    case 'tools/list':
      return formatMcpResponse(
        {
          jsonrpc: '2.0',
          id,
          result: {
            tools: TOOL_DEFINITIONS,
          },
        },
        wantsSse,
        corsHeaders,
      );

    case 'tools/call': {
      const params = rpc.params ?? {};
      const toolName = typeof params.name === 'string' ? params.name : '';
      const toolArgs =
        params.arguments && typeof params.arguments === 'object'
          ? (params.arguments as Record<string, unknown>)
          : {};

      if (!toolName) {
        return formatMcpResponse(
          {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Invalid params: "name" is required.' },
          },
          wantsSse,
          corsHeaders,
        );
      }

      try {
        const result = await dispatchTool(env, toolName, toolArgs, now);
        return formatMcpResponse(
          {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(result, null, 2),
                },
              ],
              structuredContent: result,
              isError: false,
            },
          },
          wantsSse,
          corsHeaders,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const code = err instanceof TimeboxError ? err.code : 'TOOL_ERROR';
        const runtimeState = err instanceof TimeboxError ? err.runtimeState : undefined;
        const errorPayload = {
          error: message,
          code,
          ...(runtimeState ? { runtime_state: runtimeState, connection_state: runtimeState } : {}),
        };
        return formatMcpResponse(
          {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(errorPayload, null, 2),
                },
              ],
              isError: true,
            },
          },
          wantsSse,
          corsHeaders,
        );
      }
    }

    default:
      return formatMcpResponse(
        {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: "${rpc.method}".` },
        },
        wantsSse,
        corsHeaders,
      );
  }
}
