import { isAuthorized } from './auth.js';
import { handleMcpRequest } from './mcp.js';
import { processDueCheckins } from './notifications.js';
import { generateOpenApiSpec } from './openapi.js';
import {
  ScheduleCheckinInput,
  StartTimeboxInput,
  handleCancelCheckin,
  handleCheckTimebox,
  handleGetTime,
  handleScheduleCheckin,
  handleStartTimebox,
} from './tools.js';
import { Env, TimeboxError } from './types.js';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, Accept, Mcp-Session-Id',
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function parseJsonBody<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new TimeboxError('Invalid JSON request body.', 400, 'INVALID_JSON');
  }
}

export async function handleFetch(request: Request, env: Env, now: Date = new Date()): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  // Public discovery & health endpoints
  if (request.method === 'GET' && path === '/') {
    return jsonResponse({
      name: 'timebox-server',
      version: '1.0.0',
      description: 'Real clock awareness, 4-phase pacing, and proactive check-ins for ChatGPT, Claude, and Gemini.',
      endpoints: {
        mcp: `${url.origin}/mcp`,
        openapi: `${url.origin}/openapi.json`,
        health: `${url.origin}/health`,
        rest: {
          get_time: 'GET /api/time?timezone=UTC',
          start_timebox: 'POST /api/timebox/start',
          check_timebox: 'GET /api/timebox/:session_id',
          schedule_checkin: 'POST /api/checkins',
          cancel_checkin: 'DELETE /api/checkins/:checkin_id',
        },
      },
    });
  }

  if (request.method === 'GET' && path === '/health') {
    return jsonResponse({
      status: 'ok',
      service: 'timebox-server',
      timestamp: now.toISOString(),
    });
  }

  if (request.method === 'GET' && path === '/openapi.json') {
    return jsonResponse(generateOpenApiSpec(url.origin));
  }

  // Optional API key protection for MCP & REST endpoints
  if (!isAuthorized(request, env)) {
    return jsonResponse(
      {
        error: 'Unauthorized. Provide a valid Authorization: Bearer <TIMEBOX_API_KEY> or X-API-Key header.',
        code: 'UNAUTHORIZED',
      },
      401,
    );
  }

  try {
    // MCP Streamable HTTP endpoint
    if (path === '/mcp') {
      return await handleMcpRequest(request, env, CORS_HEADERS, now);
    }

    // OpenAPI REST endpoints
    if (request.method === 'GET' && path === '/api/time') {
      const timezone = url.searchParams.get('timezone') ?? undefined;
      return jsonResponse(handleGetTime(env, { timezone }, now));
    }

    if (request.method === 'POST' && path === '/api/timebox/start') {
      const body = await parseJsonBody<StartTimeboxInput>(request);
      return jsonResponse(await handleStartTimebox(env, body, now));
    }

    const timeboxMatch = path.match(/^\/api\/timebox\/([^/]+)$/);
    if (request.method === 'GET' && timeboxMatch?.[1]) {
      const sessionId = decodeURIComponent(timeboxMatch[1]);
      const timezone = url.searchParams.get('timezone') ?? undefined;
      return jsonResponse(await handleCheckTimebox(env, { session_id: sessionId, timezone }, now));
    }

    if (request.method === 'POST' && path === '/api/checkins') {
      const body = await parseJsonBody<ScheduleCheckinInput>(request);
      return jsonResponse(await handleScheduleCheckin(env, body, now));
    }

    const checkinMatch = path.match(/^\/api\/checkins\/([^/]+)$/);
    if (request.method === 'DELETE' && checkinMatch?.[1]) {
      const checkinId = decodeURIComponent(checkinMatch[1]);
      return jsonResponse(await handleCancelCheckin(env, { checkin_id: checkinId }, now));
    }

    return jsonResponse({ error: `Route not found: ${request.method} ${path}`, code: 'NOT_FOUND' }, 404);
  } catch (err) {
    if (err instanceof TimeboxError) {
      return jsonResponse({ error: err.message, code: err.code }, err.statusCode);
    }
    const message = err instanceof Error ? err.message : 'Internal server error';
    return jsonResponse({ error: message, code: 'INTERNAL_ERROR' }, 500);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleFetch(request, env);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(processDueCheckins(env));
  },
};
