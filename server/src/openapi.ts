/**
 * Generates an OpenAPI 3.1.0 specification compatible with ChatGPT Custom GPT Actions.
 */
export function generateOpenApiSpec(baseUrl: string): Record<string, unknown> {
  const cleanBaseUrl = baseUrl.replace(/\/+$/, '');

  return {
    openapi: '3.1.0',
    info: {
      title: 'Timebox API',
      version: '1.0.0',
      description:
        'Real wall-clock awareness, Timebox 2.0 4-phase time-budgeted pacing (0-15% roadmap, 15-70% focus, 70-90% wrap-up, 90-100% finalization, 100% hard stop), and proactive scheduled check-ins with 1-tap AI deep links.',
    },
    servers: [
      {
        url: cleanBaseUrl,
        description: 'Timebox Cloudflare Worker',
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Optional API key configured via the TIMEBOX_API_KEY Worker secret.',
        },
      },
      schemas: {
        TimeResult: {
          type: 'object',
          properties: {
            utc: { type: 'string', format: 'date-time' },
            unix_seconds: { type: 'integer' },
            timezone: { type: 'string' },
            local_time: { type: 'string' },
            local_date: { type: 'string' },
            local_datetime: { type: 'string' },
            utc_offset: { type: 'string' },
          },
          required: ['utc', 'unix_seconds', 'timezone', 'local_time', 'local_date', 'local_datetime', 'utc_offset'],
        },
        StartTimeboxRequest: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short name for the timebox session.' },
            duration_minutes: { type: 'number', description: 'Duration in minutes (1-1440).' },
            goal: { type: 'string', description: 'Optional concrete goal for the session.' },
            timezone: { type: 'string', description: 'Optional IANA timezone (e.g. America/New_York).' },
          },
          required: ['title', 'duration_minutes'],
        },
        TimeboxStatus: {
          type: 'object',
          properties: {
            session_id: { type: 'string' },
            title: { type: 'string' },
            goal: { type: 'string' },
            duration_minutes: { type: 'number' },
            started_at: { type: 'string', format: 'date-time' },
            ends_at: { type: 'string', format: 'date-time' },
            timezone: { type: 'string' },
            now: { type: 'string', format: 'date-time' },
            local_now: { type: 'string' },
            elapsed_seconds: { type: 'integer' },
            remaining_seconds: { type: 'integer' },
            overtime_seconds: { type: 'integer' },
            percent_elapsed: { type: 'number' },
            phase: { type: 'string', enum: ['roadmap', 'focus', 'wrapup', 'finalization', 'hard_stop'] },
            phase_band: { type: 'string', enum: ['0-15%', '15-70%', '70-90%', '90-100%', '100%'] },
            phase_label: { type: 'string' },
            is_overtime: { type: 'boolean' },
            guidance: { type: 'string' },
            next_action: { type: 'string' },
          },
          required: [
            'session_id',
            'title',
            'duration_minutes',
            'started_at',
            'ends_at',
            'timezone',
            'now',
            'elapsed_seconds',
            'remaining_seconds',
            'percent_elapsed',
            'phase',
            'phase_band',
            'is_overtime',
            'guidance',
          ],
        },
        ScheduleCheckinRequest: {
          type: 'object',
          properties: {
            message: { type: 'string', description: 'Short reminder message.' },
            prompt: { type: 'string', description: 'Optional prompt pre-loaded in the 1-tap AI deep link.' },
            delay_minutes: { type: 'number', description: 'Minutes from now until delivery.' },
            trigger_at: { type: 'string', format: 'date-time', description: 'ISO-8601 future trigger time.' },
            ai_client: { type: 'string', enum: ['chatgpt', 'claude', 'gemini'] },
            channel: { type: 'string', enum: ['telegram', 'discord', 'ntfy', 'webhook'] },
            target: { type: 'string', description: 'Optional target override (chat_id or webhook URL).' },
            session_id: { type: 'string', description: 'Optional associated timebox session ID.' },
          },
          required: ['message'],
        },
        ScheduledCheckin: {
          type: 'object',
          properties: {
            checkin_id: { type: 'string' },
            message: { type: 'string' },
            prompt: { type: 'string' },
            trigger_at: { type: 'string', format: 'date-time' },
            created_at: { type: 'string', format: 'date-time' },
            ai_client: { type: 'string', enum: ['chatgpt', 'claude', 'gemini'] },
            channel: { type: 'string', enum: ['telegram', 'discord', 'ntfy', 'webhook'] },
            deep_link: { type: 'string', format: 'uri' },
            status: { type: 'string', enum: ['scheduled', 'sent', 'cancelled', 'failed'] },
            session_id: { type: 'string' },
          },
          required: [
            'checkin_id',
            'message',
            'prompt',
            'trigger_at',
            'created_at',
            'ai_client',
            'channel',
            'deep_link',
            'status',
          ],
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            code: { type: 'string' },
          },
          required: ['error'],
        },
      },
    },
    paths: {
      '/api/time': {
        get: {
          operationId: 'getTime',
          summary: 'Get current UTC and local timezone time',
          parameters: [
            {
              name: 'timezone',
              in: 'query',
              required: false,
              description: 'IANA timezone identifier (e.g. America/New_York, UTC).',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Current time details',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TimeResult' },
                },
              },
            },
            '400': {
              description: 'Invalid timezone',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/timebox/start': {
        post: {
          operationId: 'startTimebox',
          summary: 'Start a new timebox session',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StartTimeboxRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Created timebox session with initial pacing phase',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TimeboxStatus' },
                },
              },
            },
            '400': {
              description: 'Validation error',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/timebox/{session_id}': {
        get: {
          operationId: 'checkTimebox',
          summary: 'Check elapsed/remaining time and current pacing phase',
          parameters: [
            {
              name: 'session_id',
              in: 'path',
              required: true,
              description: 'The session_id returned by startTimebox.',
              schema: { type: 'string' },
            },
            {
              name: 'timezone',
              in: 'query',
              required: false,
              description: 'Optional IANA timezone override.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Current timebox status and pacing guidance',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TimeboxStatus' },
                },
              },
            },
            '404': {
              description: 'Timebox session not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/checkins': {
        post: {
          operationId: 'scheduleCheckin',
          summary: 'Schedule a proactive check-in with a 1-tap AI deep link',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ScheduleCheckinRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Scheduled check-in confirmation',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ScheduledCheckin' },
                },
              },
            },
            '400': {
              description: 'Validation error',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/checkins/{checkin_id}': {
        delete: {
          operationId: 'cancelCheckin',
          summary: 'Cancel a scheduled check-in',
          parameters: [
            {
              name: 'checkin_id',
              in: 'path',
              required: true,
              description: 'The checkin_id returned by scheduleCheckin.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Cancelled check-in record',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ScheduledCheckin' },
                },
              },
            },
            '404': {
              description: 'Check-in not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
    },
  };
}
