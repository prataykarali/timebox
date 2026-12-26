import { TimeboxAlarmDO } from './alarm-do.js';
import { isAuthorized } from './auth.js';
import { handleMcpRequest } from './mcp.js';
import { processDueCheckins } from './notifications.js';
import { generateOpenApiSpec } from './openapi.js';
import {
  DispatchAiMessageInput,
  RegisterAiProviderInput,
  ScheduleAlarmInput,
  handleCancelDispatch,
  handleDispatchAiMessage,
  handleGetDispatchStatus,
  handleGetResumeContext,
  handleRegisterAiProvider,
  handleScheduleAlarm,
  processDueAlarms,
} from './relay.js';
import {
  CreateResumeSnapshotInput,
  FinishTimeboxInput,
  ResumeTimeboxInput,
  ScheduleCheckinInput,
  StartTimeboxInput,
  UpdateTimeboxInput,
  handleCancelCheckin,
  handleCheckTimebox,
  handleCreateResumeSnapshot,
  handleFinishTimebox,
  handleGetTime,
  handleResumeTimebox,
  handleScheduleCheckin,
  handleStartTimebox,
  handleUpdateTimebox,
} from './tools.js';
import { Env, TimeboxError } from './types.js';

export { TimeboxAlarmDO };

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
      version: '2.2.0',
      description:
        'Timebox 2.0 + Timebox Relay: real clock awareness, 4-phase pacing, Durable Objects alarm engine, Level 2 resume_link continuation, and opt-in Level 3 AI API dispatch.',
      endpoints: {
        mcp: `${url.origin}/mcp`,
        openapi: `${url.origin}/openapi.json`,
        health: `${url.origin}/health`,
        rest: {
          get_time: 'GET /api/time?timezone=UTC',
          start_timebox: 'POST /api/timebox/start',
          check_timebox: 'GET /api/timebox/:session_id',
          update_timebox: 'POST /api/timebox/:session_id/update',
          finish_timebox: 'POST /api/timebox/:session_id/finish',
          create_resume_snapshot: 'POST /api/resume',
          get_resume_context: 'GET /api/resume/:resume_token',
          resume_timebox: 'POST /api/timebox/resume',
          schedule_checkin: 'POST /api/checkins',
          cancel_checkin: 'DELETE /api/checkins/:checkin_id',
          schedule_alarm: 'POST /api/alarms',
          register_ai_provider: 'POST /api/providers',
          dispatch_ai_message: 'POST /api/dispatch',
          get_dispatch_status: 'GET /api/dispatch/:dispatch_id',
          cancel_dispatch: 'DELETE /api/dispatch/:dispatch_id',
        },
      },
    });
  }

  if (request.method === 'GET' && path === '/health') {
    const runtimeState = env.TIMEBOX_KV ? 'connected' : 'degraded';
    return jsonResponse({
      status: runtimeState === 'connected' ? 'ok' : 'degraded',
      service: 'timebox-server',
      runtime_state: runtimeState,
      connection_state: runtimeState,
      alarm_engine: env.TIMEBOX_ALARMS ? 'durable_object' : 'kv_fallback',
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

    if (request.method === 'POST' && path === '/api/timebox/resume') {
      const body = await parseJsonBody<ResumeTimeboxInput>(request);
      return jsonResponse(await handleResumeTimebox(env, body, now));
    }

    if (request.method === 'POST' && path === '/api/resume') {
      const body = await parseJsonBody<CreateResumeSnapshotInput>(request);
      return jsonResponse(await handleCreateResumeSnapshot(env, body, now));
    }

    const resumeContextMatch = path.match(/^\/api\/resume\/([^/]+)$/);
    if (request.method === 'GET' && resumeContextMatch?.[1]) {
      const resumeToken = decodeURIComponent(resumeContextMatch[1]);
      return jsonResponse(await handleGetResumeContext(env, { resume_token: resumeToken }, now));
    }

    const timeboxUpdateMatch = path.match(/^\/api\/timebox\/([^/]+)\/update$/);
    if (request.method === 'POST' && timeboxUpdateMatch?.[1]) {
      const sessionId = decodeURIComponent(timeboxUpdateMatch[1]);
      const body = await parseJsonBody<Omit<UpdateTimeboxInput, 'session_id'>>(request);
      return jsonResponse(await handleUpdateTimebox(env, { ...body, session_id: sessionId }, now));
    }

    const timeboxFinishMatch = path.match(/^\/api\/timebox\/([^/]+)\/finish$/);
    if (request.method === 'POST' && timeboxFinishMatch?.[1]) {
      const sessionId = decodeURIComponent(timeboxFinishMatch[1]);
      const body = await parseJsonBody<Omit<FinishTimeboxInput, 'session_id'>>(request);
      return jsonResponse(await handleFinishTimebox(env, { ...body, session_id: sessionId }, now));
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

    // Timebox Relay REST endpoints
    if (request.method === 'POST' && path === '/api/alarms') {
      const body = await parseJsonBody<ScheduleAlarmInput>(request);
      return jsonResponse(await handleScheduleAlarm(env, body, now));
    }

    if (request.method === 'POST' && path === '/api/providers') {
      const body = await parseJsonBody<RegisterAiProviderInput>(request);
      return jsonResponse(await handleRegisterAiProvider(env, body, now));
    }

    if (request.method === 'POST' && path === '/api/dispatch') {
      const body = await parseJsonBody<DispatchAiMessageInput>(request);
      return jsonResponse(await handleDispatchAiMessage(env, body, now));
    }

    const dispatchMatch = path.match(/^\/api\/dispatch\/([^/]+)$/);
    if (dispatchMatch?.[1]) {
      const dispatchId = decodeURIComponent(dispatchMatch[1]);
      if (request.method === 'GET') {
        return jsonResponse(await handleGetDispatchStatus(env, { dispatch_id: dispatchId }));
      }
      if (request.method === 'DELETE') {
        return jsonResponse(await handleCancelDispatch(env, { dispatch_id: dispatchId }, now));
      }
    }

    return jsonResponse({ error: `Route not found: ${request.method} ${path}`, code: 'NOT_FOUND' }, 404);
  } catch (err) {
    if (err instanceof TimeboxError) {
      return jsonResponse(
        {
          error: err.message,
          code: err.code,
          ...(err.runtimeState ? { runtime_state: err.runtimeState, connection_state: err.runtimeState } : {}),
        },
        err.statusCode,
      );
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
    ctx.waitUntil(Promise.all([processDueCheckins(env), processDueAlarms(env)]));
  },
};
