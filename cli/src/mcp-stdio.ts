import readline from 'node:readline';
import { LocalScheduler } from './scheduler.js';
import { StateStore } from './store.js';
import { TOOL_DEFINITIONS, ToolEnvConfig, dispatchTool, dispatchToolAsync } from './tools.js';
import { JsonRpcRequest, JsonRpcResponse, TimeboxError } from './types.js';

export const MCP_PROTOCOL_VERSION = '2025-03-26';
export const SERVER_NAME = 'timebox-mcp';
export const SERVER_VERSION = '1.2.0';

export interface McpHandlerContext {
  store: StateStore;
  now?: () => Date;
  config?: ToolEnvConfig;
}

function formatToolError(id: string | number | null, err: unknown): JsonRpcResponse {
  const message = err instanceof Error ? err.message : String(err);
  const code = err instanceof TimeboxError ? err.code : 'TOOL_ERROR';
  const runtimeState = err instanceof TimeboxError ? err.runtimeState : undefined;
  const errorPayload = {
    error: message,
    code,
    ...(runtimeState ? { runtime_state: runtimeState, connection_state: runtimeState } : {}),
  };
  return {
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
  };
}

function formatToolSuccess(id: string | number | null, result: unknown): JsonRpcResponse {
  return {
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
  };
}

/**
 * Handles a single JSON-RPC 2.0 request line or parsed message synchronously.
 * Returns null for notifications (requests without an "id") per JSON-RPC 2.0.
 */
export function handleJsonRpcLine(
  rawLine: string,
  context: McpHandlerContext,
): JsonRpcResponse | null {
  const trimmed = rawLine.trim();
  if (!trimmed) {
    return null;
  }

  let rpc: JsonRpcRequest;
  try {
    rpc = JSON.parse(trimmed) as JsonRpcRequest;
  } catch {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: invalid JSON message.' },
    };
  }

  return handleJsonRpcRequest(rpc, context);
}

/**
 * Async version of handleJsonRpcLine supporting async tools such as dispatch_ai_message.
 */
export async function handleJsonRpcLineAsync(
  rawLine: string,
  context: McpHandlerContext,
): Promise<JsonRpcResponse | null> {
  const trimmed = rawLine.trim();
  if (!trimmed) {
    return null;
  }

  let rpc: JsonRpcRequest;
  try {
    rpc = JSON.parse(trimmed) as JsonRpcRequest;
  } catch {
    return {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: invalid JSON message.' },
    };
  }

  return handleJsonRpcRequestAsync(rpc, context);
}

export function handleJsonRpcRequest(
  rpc: JsonRpcRequest,
  context: McpHandlerContext,
): JsonRpcResponse | null {
  if (!rpc || typeof rpc !== 'object' || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id: rpc && typeof rpc === 'object' && rpc.id !== undefined ? rpc.id : null,
      error: { code: -32600, message: 'Invalid Request: expected JSON-RPC 2.0 object with "method".' },
    };
  }

  // JSON-RPC notifications (no id) must not produce a response.
  if (rpc.id === undefined) {
    return null;
  }

  const id = rpc.id;
  const now = context.now ? context.now() : new Date();

  switch (rpc.method) {
    case 'initialize': {
      const requestedVersion =
        rpc.params && typeof rpc.params.protocolVersion === 'string'
          ? rpc.params.protocolVersion
          : MCP_PROTOCOL_VERSION;
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: requestedVersion || MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: {},
          },
          serverInfo: {
            name: SERVER_NAME,
            version: SERVER_VERSION,
          },
        },
      };
    }

    case 'ping':
      return {
        jsonrpc: '2.0',
        id,
        result: {},
      };

    case 'tools/list':
      return {
        jsonrpc: '2.0',
        id,
        result: {
          tools: TOOL_DEFINITIONS,
        },
      };

    case 'tools/call': {
      const params = rpc.params ?? {};
      const toolName = typeof params.name === 'string' ? params.name : '';
      const toolArgs =
        params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};

      if (!toolName) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: 'Invalid params: "name" is required.' },
        };
      }

      try {
        const result = dispatchTool(context.store, toolName, toolArgs, now, context.config);
        return formatToolSuccess(id, result);
      } catch (err) {
        return formatToolError(id, err);
      }
    }

    default:
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: "${rpc.method}".` },
      };
  }
}

export async function handleJsonRpcRequestAsync(
  rpc: JsonRpcRequest,
  context: McpHandlerContext,
): Promise<JsonRpcResponse | null> {
  if (rpc && typeof rpc === 'object' && rpc.jsonrpc === '2.0' && rpc.method === 'tools/call' && rpc.id !== undefined) {
    const params = rpc.params ?? {};
    const toolName = typeof params.name === 'string' ? params.name : '';
    const toolArgs =
      params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
        ? (params.arguments as Record<string, unknown>)
        : {};

    if (!toolName) {
      return {
        jsonrpc: '2.0',
        id: rpc.id,
        error: { code: -32602, message: 'Invalid params: "name" is required.' },
      };
    }

    const now = context.now ? context.now() : new Date();
    try {
      const result = await dispatchToolAsync(context.store, toolName, toolArgs, now, context.config);
      return formatToolSuccess(rpc.id, result);
    } catch (err) {
      return formatToolError(rpc.id, err);
    }
  }

  return handleJsonRpcRequest(rpc, context);
}

export interface StdioServerOptions {
  store?: StateStore;
  input?: NodeJS.ReadableStream;
  output?: NodeJS.WritableStream;
  enableScheduler?: boolean;
  schedulerIntervalMs?: number;
  now?: () => Date;
  config?: ToolEnvConfig;
}

export interface RunningStdioServer {
  close: () => void;
  done: Promise<void>;
}

/**
 * Starts the newline-delimited JSON-RPC 2.0 MCP server over STDIO.
 */
export function startStdioServer(options: StdioServerOptions = {}): RunningStdioServer {
  const store = options.store ?? new StateStore();
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const enableScheduler = options.enableScheduler ?? true;

  const scheduler = enableScheduler
    ? new LocalScheduler(store, {}, options.schedulerIntervalMs ?? 5000)
    : null;
  scheduler?.start();

  const rl = readline.createInterface({
    input,
    crlfDelay: Infinity,
  });

  const context: McpHandlerContext = {
    store,
    now: options.now,
    config: options.config,
  };

  let chain: Promise<void> = Promise.resolve();

  rl.on('line', (line) => {
    chain = chain.then(async () => {
      const response = await handleJsonRpcLineAsync(line, context);
      if (response) {
        output.write(`${JSON.stringify(response)}\n`);
      }
    });
  });

  const done = new Promise<void>((resolve) => {
    rl.once('close', () => {
      void chain.finally(() => {
        scheduler?.stop();
        resolve();
      });
    });
  });

  return {
    close: () => {
      scheduler?.stop();
      rl.close();
    },
    done,
  };
}
