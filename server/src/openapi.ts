/**
 * Generates an OpenAPI 3.1.0 specification compatible with ChatGPT Custom GPT Actions.
 */
export function generateOpenApiSpec(baseUrl: string): Record<string, unknown> {
  const cleanBaseUrl = baseUrl.replace(/\/+$/, '');

  return {
    openapi: '3.1.0',
    info: {
      title: 'Timebox API',
      version: '2.2.0',
      description:
        'Timebox 2.0 + Timebox Relay: real wall-clock awareness, 4-phase time-budgeted pacing (0-15% roadmap, 15-70% focus, 70-90% wrap-up, 90-100% finalization, 100% hard stop), Interruption Recovery, Honest Completion, Cross-Chat Resume tokens, Cloudflare Durable Objects real alarm engine, Level 2 resume_link delivery, and opt-in Level 3 server-side AI API dispatch.',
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
            objective: { type: 'string', description: 'Optional V2 concrete objective (defaults to title).' },
            definition_of_done: { type: 'string', description: 'Optional Definition of Done criteria.' },
            scope_level: {
              type: 'string',
              enum: ['minimum_viable', 'standard', 'stretch'],
              description: 'Scope Ladder tier (default: standard).',
            },
            profile: {
              type: 'string',
              enum: ['developer', 'study', 'general_sprint'],
              description: 'Task profile (default: general_sprint).',
            },
            timezone: { type: 'string', description: 'Optional IANA timezone (e.g. America/New_York).' },
          },
          required: ['title', 'duration_minutes'],
        },
        UpdateTimeboxRequest: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: ['pause', 'resume', 'extend', 'replan'],
              description: 'Interruption Recovery action to perform.',
            },
            extend_minutes: {
              type: 'number',
              description: 'Positive minutes to add when action is "extend".',
            },
            objective: {
              type: 'string',
              description: 'Updated objective when action is "replan".',
            },
            definition_of_done: {
              type: 'string',
              description: 'Updated Definition of Done when action is "replan".',
            },
            scope_level: {
              type: 'string',
              enum: ['minimum_viable', 'standard', 'stretch'],
              description: 'Updated Scope Ladder tier when action is "replan".',
            },
            timezone: {
              type: 'string',
              description: 'Optional IANA timezone override for local_now.',
            },
          },
          required: ['action'],
        },
        TimeboxStatus: {
          type: 'object',
          properties: {
            session_id: { type: 'string' },
            title: { type: 'string' },
            goal: { type: 'string' },
            objective: { type: 'string' },
            definition_of_done: { type: 'string' },
            scope_level: { type: 'string', enum: ['minimum_viable', 'standard', 'stretch'] },
            profile: { type: 'string', enum: ['developer', 'study', 'general_sprint'] },
            duration_minutes: { type: 'number' },
            started_at: { type: 'string', format: 'date-time' },
            ends_at: { type: 'string', format: 'date-time' },
            timezone: { type: 'string' },
            now: { type: 'string', format: 'date-time' },
            server_now: { type: 'string', format: 'date-time' },
            local_now: { type: 'string' },
            elapsed_seconds: { type: 'integer' },
            remaining_seconds: { type: 'integer' },
            overtime_seconds: { type: 'integer' },
            percent_elapsed: { type: 'number' },
            elapsed_percent: { type: 'number' },
            phase: { type: 'string', enum: ['roadmap', 'focus', 'wrapup', 'finalization', 'hard_stop'] },
            canonical_phase: { type: 'string', enum: ['roadmap', 'focus', 'wrap_up', 'finalization', 'expired'] },
            phase_band: { type: 'string', enum: ['0-15%', '15-70%', '70-90%', '90-100%', '100%'] },
            phase_label: { type: 'string' },
            is_overtime: { type: 'boolean' },
            paused: { type: 'boolean' },
            paused_at: { type: 'string', format: 'date-time' },
            finished: { type: 'boolean' },
            finished_at: { type: 'string', format: 'date-time' },
            honest_completion: {
              type: 'string',
              enum: ['verified_complete', 'partial_verified', 'blocked', 'failed', 'stopped_unverified'],
            },
            runtime_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            connection_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            status_header: { type: 'string' },
            guidance: { type: 'string' },
            next_action: { type: 'string' },
          },
          required: [
            'session_id',
            'title',
            'objective',
            'scope_level',
            'profile',
            'duration_minutes',
            'started_at',
            'ends_at',
            'timezone',
            'now',
            'server_now',
            'elapsed_seconds',
            'remaining_seconds',
            'percent_elapsed',
            'elapsed_percent',
            'phase',
            'canonical_phase',
            'phase_band',
            'is_overtime',
            'paused',
            'finished',
            'runtime_state',
            'connection_state',
            'status_header',
            'guidance',
          ],
        },
        CompletionSummary: {
          type: 'object',
          properties: {
            completed: { type: 'array', items: { type: 'string' } },
            unfinished: { type: 'array', items: { type: 'string' } },
            decisions: { type: 'array', items: { type: 'string' } },
            next_action: { type: 'string' },
          },
          required: ['completed', 'unfinished', 'decisions', 'next_action'],
        },
        ResumeSnapshot: {
          type: 'object',
          properties: {
            objective: { type: 'string' },
            definition_of_done: { type: 'string' },
            completed: { type: 'array', items: { type: 'string' } },
            unfinished: { type: 'array', items: { type: 'string' } },
            decisions: { type: 'array', items: { type: 'string' } },
            next_action: { type: 'string' },
            profile: { type: 'string', enum: ['developer', 'study', 'general_sprint'] },
            scope_level: { type: 'string', enum: ['minimum_viable', 'standard', 'stretch'] },
            honest_completion: {
              type: 'string',
              enum: ['verified_complete', 'partial_verified', 'blocked', 'failed', 'stopped_unverified'],
            },
            source_session_id: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' },
            expires_at: { type: 'string', format: 'date-time' },
          },
          required: [
            'objective',
            'completed',
            'unfinished',
            'decisions',
            'next_action',
            'profile',
            'scope_level',
            'created_at',
            'expires_at',
          ],
        },
        FinishTimeboxRequest: {
          type: 'object',
          properties: {
            honest_completion: {
              type: 'string',
              enum: ['verified_complete', 'partial_verified', 'blocked', 'failed', 'stopped_unverified'],
              description: 'Honest Completion state for the session.',
            },
            completed: { type: 'array', items: { type: 'string' } },
            unfinished: { type: 'array', items: { type: 'string' } },
            decisions: { type: 'array', items: { type: 'string' } },
            next_action: { type: 'string' },
            create_resume_token: {
              type: 'boolean',
              description: 'Whether to generate a short-lived opaque cross-chat Resume Token.',
            },
            resume_ttl_hours: {
              type: 'number',
              description: 'Optional TTL in hours for the resume token (default 24, max 168).',
            },
          },
          required: ['honest_completion'],
        },
        FinishTimeboxResult: {
          type: 'object',
          properties: {
            session_id: { type: 'string' },
            title: { type: 'string' },
            objective: { type: 'string' },
            definition_of_done: { type: 'string' },
            scope_level: { type: 'string', enum: ['minimum_viable', 'standard', 'stretch'] },
            profile: { type: 'string', enum: ['developer', 'study', 'general_sprint'] },
            finished: { type: 'boolean' },
            finished_at: { type: 'string', format: 'date-time' },
            server_now: { type: 'string', format: 'date-time' },
            honest_completion: {
              type: 'string',
              enum: ['verified_complete', 'partial_verified', 'blocked', 'failed', 'stopped_unverified'],
            },
            honest_completion_label: { type: 'string' },
            verified: { type: 'boolean' },
            runtime_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            connection_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            status_header: { type: 'string' },
            summary: { $ref: '#/components/schemas/CompletionSummary' },
            resume_token: { type: 'string' },
            resume_expires_at: { type: 'string', format: 'date-time' },
            resume_snapshot: { $ref: '#/components/schemas/ResumeSnapshot' },
          },
          required: [
            'session_id',
            'title',
            'objective',
            'scope_level',
            'profile',
            'finished',
            'finished_at',
            'server_now',
            'honest_completion',
            'honest_completion_label',
            'verified',
            'runtime_state',
            'connection_state',
            'status_header',
            'summary',
          ],
        },
        CreateResumeSnapshotRequest: {
          type: 'object',
          properties: {
            session_id: { type: 'string' },
            objective: { type: 'string' },
            definition_of_done: { type: 'string' },
            completed: { type: 'array', items: { type: 'string' } },
            unfinished: { type: 'array', items: { type: 'string' } },
            decisions: { type: 'array', items: { type: 'string' } },
            next_action: { type: 'string' },
            profile: { type: 'string', enum: ['developer', 'study', 'general_sprint'] },
            scope_level: { type: 'string', enum: ['minimum_viable', 'standard', 'stretch'] },
            honest_completion: {
              type: 'string',
              enum: ['verified_complete', 'partial_verified', 'blocked', 'failed', 'stopped_unverified'],
            },
            ttl_hours: { type: 'number', description: 'Optional TTL in hours (default 24, max 168).' },
          },
          required: ['next_action'],
        },
        CreateResumeSnapshotResult: {
          type: 'object',
          properties: {
            resume_token: { type: 'string' },
            expires_at: { type: 'string', format: 'date-time' },
            runtime_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            connection_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            snapshot: { $ref: '#/components/schemas/ResumeSnapshot' },
          },
          required: ['resume_token', 'expires_at', 'runtime_state', 'connection_state', 'snapshot'],
        },
        ResumeTimeboxRequest: {
          type: 'object',
          properties: {
            resume_token: { type: 'string', description: 'Short-lived opaque resume token (tb_res_...).' },
            start_new_session: {
              type: 'boolean',
              description: 'Start a fresh timebox session pre-populated from the snapshot (default true).',
            },
            duration_minutes: {
              type: 'number',
              description: 'Duration in minutes when starting a new session (default 25).',
            },
            title: { type: 'string', description: 'Optional title override for the new session.' },
            timezone: { type: 'string', description: 'Optional IANA timezone.' },
          },
          required: ['resume_token'],
        },
        ResumeTimeboxResult: {
          type: 'object',
          properties: {
            resume_token: { type: 'string' },
            resumed: { type: 'boolean' },
            runtime_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            connection_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            snapshot: { $ref: '#/components/schemas/ResumeSnapshot' },
            session: { $ref: '#/components/schemas/TimeboxStatus' },
          },
          required: ['resume_token', 'resumed', 'runtime_state', 'connection_state', 'snapshot'],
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
            dedupe_id: {
              type: 'string',
              description: 'Optional idempotency key to prevent duplicate scheduled reminders.',
            },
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
            dedupe_id: { type: 'string' },
            deduplicated: { type: 'boolean' },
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
            runtime_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            connection_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
          },
          required: ['error'],
        },
        ScheduleAlarmRequest: {
          type: 'object',
          properties: {
            session_id: { type: 'string' },
            title: { type: 'string' },
            deadline_at: { type: 'string', format: 'date-time' },
            duration_minutes: { type: 'number' },
            dedupe_id: { type: 'string' },
            notify_channels: {
              type: 'array',
              items: { type: 'string', enum: ['telegram', 'discord', 'ntfy', 'webhook'] },
            },
            delivery_mode: { type: 'string', enum: ['resume_link', 'api_dispatch'] },
            target_ai: { type: 'string', enum: ['chatgpt', 'claude', 'gemini'] },
            auto_execute: { type: 'boolean' },
            prompt: { type: 'string' },
            objective: { type: 'string' },
            next_action: { type: 'string' },
            completed: { type: 'array', items: { type: 'string' } },
            unfinished: { type: 'array', items: { type: 'string' } },
            decisions: { type: 'array', items: { type: 'string' } },
            resume_token: { type: 'string' },
            provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
            model: { type: 'string' },
            max_tokens: { type: 'integer' },
            max_retries: { type: 'integer' },
          },
        },
        ScheduledAlarm: {
          type: 'object',
          properties: {
            alarm_id: { type: 'string' },
            event: { type: 'string', enum: ['timebox.session.expired'] },
            session_id: { type: 'string' },
            title: { type: 'string' },
            deadline_at: { type: 'string', format: 'date-time' },
            created_at: { type: 'string', format: 'date-time' },
            status: { type: 'string', enum: ['scheduled', 'firing', 'fired', 'failed', 'cancelled'] },
            delivery_mode: { type: 'string', enum: ['resume_link', 'api_dispatch'] },
            target_ai: { type: 'string', enum: ['chatgpt', 'claude', 'gemini'] },
            auto_execute: { type: 'boolean' },
            notify_channels: {
              type: 'array',
              items: { type: 'string', enum: ['telegram', 'discord', 'ntfy', 'webhook'] },
            },
            resume_token: { type: 'string' },
            resume_link: { type: 'string', format: 'uri' },
            prompt: { type: 'string' },
            provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
            model: { type: 'string' },
            max_tokens: { type: 'integer' },
            dispatch_id: { type: 'string' },
            dedupe_id: { type: 'string' },
            deduplicated: { type: 'boolean' },
            engine: { type: 'string', enum: ['durable_object', 'kv_fallback'] },
            attempts: { type: 'integer' },
            max_retries: { type: 'integer' },
            fired_at: { type: 'string', format: 'date-time' },
            cancelled_at: { type: 'string', format: 'date-time' },
            last_error: { type: 'string' },
          },
          required: [
            'alarm_id',
            'event',
            'title',
            'deadline_at',
            'created_at',
            'status',
            'delivery_mode',
            'target_ai',
            'auto_execute',
            'notify_channels',
            'resume_token',
            'resume_link',
            'engine',
            'attempts',
            'max_retries',
          ],
        },
        RegisterAiProviderRequest: {
          type: 'object',
          properties: {
            provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
            enabled: { type: 'boolean' },
            auto_execute: { type: 'boolean' },
            model: { type: 'string' },
            max_tokens: { type: 'integer' },
            max_dispatches: { type: 'integer' },
            key_ref: { type: 'string', description: 'Server-side secret name (never raw API key).' },
          },
          required: ['provider'],
        },
        RegisteredAIProvider: {
          type: 'object',
          properties: {
            provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
            enabled: { type: 'boolean' },
            auto_execute: { type: 'boolean' },
            model: { type: 'string' },
            max_tokens: { type: 'integer' },
            max_dispatches: { type: 'integer' },
            dispatches_used: { type: 'integer' },
            key_ref: { type: 'string' },
            has_server_key: { type: 'boolean' },
            registered_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
          },
          required: [
            'provider',
            'enabled',
            'auto_execute',
            'model',
            'max_tokens',
            'max_dispatches',
            'dispatches_used',
            'key_ref',
            'has_server_key',
            'registered_at',
            'updated_at',
          ],
        },
        DispatchAiMessageRequest: {
          type: 'object',
          properties: {
            provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
            prompt: { type: 'string' },
            resume_token: { type: 'string' },
            system_prompt: { type: 'string' },
            model: { type: 'string' },
            max_tokens: { type: 'integer' },
            auto_execute: { type: 'boolean' },
            dedupe_id: { type: 'string' },
            session_id: { type: 'string' },
            alarm_id: { type: 'string' },
          },
          required: ['provider', 'auto_execute'],
        },
        DispatchJob: {
          type: 'object',
          properties: {
            dispatch_id: { type: 'string' },
            provider: { type: 'string', enum: ['openai', 'claude', 'gemini'] },
            model: { type: 'string' },
            delivery_mode: { type: 'string', enum: ['api_dispatch'] },
            status: { type: 'string', enum: ['queued', 'running', 'completed', 'failed', 'cancelled'] },
            auto_execute: { type: 'boolean' },
            max_tokens: { type: 'integer' },
            prompt_preview: { type: 'string' },
            session_id: { type: 'string' },
            alarm_id: { type: 'string' },
            resume_token: { type: 'string' },
            dedupe_id: { type: 'string' },
            deduplicated: { type: 'boolean' },
            created_at: { type: 'string', format: 'date-time' },
            started_at: { type: 'string', format: 'date-time' },
            completed_at: { type: 'string', format: 'date-time' },
            cancelled_at: { type: 'string', format: 'date-time' },
            result_summary: { type: 'string' },
            provider_response_id: { type: 'string' },
            error: { type: 'string' },
          },
          required: [
            'dispatch_id',
            'provider',
            'model',
            'delivery_mode',
            'status',
            'auto_execute',
            'max_tokens',
            'prompt_preview',
            'created_at',
          ],
        },
        CancelDispatchResult: {
          type: 'object',
          properties: {
            cancelled: { type: 'boolean' },
            status: { type: 'string', enum: ['cancelled', 'completed', 'failed'] },
            dispatch: { $ref: '#/components/schemas/DispatchJob' },
            alarm: { $ref: '#/components/schemas/ScheduledAlarm' },
          },
          required: ['cancelled', 'status'],
        },
        ResumeContextResult: {
          type: 'object',
          properties: {
            resume_token: { type: 'string' },
            valid: { type: 'boolean' },
            expires_at: { type: 'string', format: 'date-time' },
            runtime_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            connection_state: { type: 'string', enum: ['connected', 'degraded', 'expired'] },
            snapshot: { $ref: '#/components/schemas/ResumeSnapshot' },
            resume_links: {
              type: 'object',
              properties: {
                chatgpt: { type: 'string', format: 'uri' },
                claude: { type: 'string', format: 'uri' },
                gemini: { type: 'string', format: 'uri' },
              },
            },
          },
          required: ['resume_token', 'valid', 'expires_at', 'runtime_state', 'connection_state', 'snapshot', 'resume_links'],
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
      '/api/timebox/{session_id}/update': {
        post: {
          operationId: 'updateTimebox',
          summary: 'Pause, resume, extend, or replan an active timebox session',
          parameters: [
            {
              name: 'session_id',
              in: 'path',
              required: true,
              description: 'The session_id of the active timebox.',
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/UpdateTimeboxRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Updated timebox status',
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
            '404': {
              description: 'Timebox session not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
            '409': {
              description: 'Invalid state transition',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/timebox/{session_id}/finish': {
        post: {
          operationId: 'finishTimebox',
          summary: 'Finish a timebox session with an Honest Completion state and optional Resume Token',
          parameters: [
            {
              name: 'session_id',
              in: 'path',
              required: true,
              description: 'The session_id to close.',
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/FinishTimeboxRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Honest Completion summary and optional Resume Token',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/FinishTimeboxResult' },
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
            '404': {
              description: 'Timebox session not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
            '409': {
              description: 'Session already finished',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/resume': {
        post: {
          operationId: 'createResumeSnapshot',
          summary: 'Create a short-lived opaque Resume Token for cross-chat continuation',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateResumeSnapshotRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Created opaque resume token and snapshot',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/CreateResumeSnapshotResult' },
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
      '/api/timebox/resume': {
        post: {
          operationId: 'resumeTimebox',
          summary: 'Redeem an opaque Resume Token to restore snapshot context and optionally start a new session',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ResumeTimeboxRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Restored snapshot and optional newly started timebox session',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ResumeTimeboxResult' },
                },
              },
            },
            '404': {
              description: 'Resume token not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
            '410': {
              description: 'Resume token expired',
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
          summary: 'Schedule a proactive check-in with a 1-tap AI deep link and optional deduplication',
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
      '/api/resume/{resume_token}': {
        get: {
          operationId: 'getResumeContext',
          summary: 'Retrieve approved continuation context and Level 2 resume_links for an opaque tb_res_<random> token',
          parameters: [
            {
              name: 'resume_token',
              in: 'path',
              required: true,
              description: 'Opaque tb_res_<random> resume token.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Approved resume context and Level 2 continuation links',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ResumeContextResult' },
                },
              },
            },
            '404': {
              description: 'Resume token not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
            '410': {
              description: 'Resume token expired',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/alarms': {
        post: {
          operationId: 'scheduleAlarm',
          summary: 'Schedule an independent Timebox Relay deadline alarm (timebox.session.expired)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ScheduleAlarmRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Scheduled alarm with Level 2 resume_link and optional queued dispatch_id',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ScheduledAlarm' },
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
            '403': {
              description: 'Opt-in or provider authorization required for api_dispatch',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/providers': {
        post: {
          operationId: 'registerAiProvider',
          summary: 'Register and authorize an AI provider for opt-in Level 3 api_dispatch',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RegisterAiProviderRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Registered provider configuration (never echoes secrets)',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/RegisteredAIProvider' },
                },
              },
            },
            '400': {
              description: 'Validation error or raw secret rejected',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/dispatch': {
        post: {
          operationId: 'dispatchAiMessage',
          summary: 'Invoke an explicitly opted-in, authorized AI provider API server-side (Level 3)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DispatchAiMessageRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Dispatch job status and result summary',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/DispatchJob' },
                },
              },
            },
            '403': {
              description: 'Opt-in or provider authorization required',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
            '429': {
              description: 'Dispatch budget cap exceeded',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
      },
      '/api/dispatch/{dispatch_id}': {
        get: {
          operationId: 'getDispatchStatus',
          summary: 'Get lifecycle status and result summary of an AI dispatch job',
          parameters: [
            {
              name: 'dispatch_id',
              in: 'path',
              required: true,
              description: 'The dispatch_id returned by dispatchAiMessage or scheduleAlarm.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Current dispatch job record',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/DispatchJob' },
                },
              },
            },
            '404': {
              description: 'Dispatch job not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorResponse' },
                },
              },
            },
          },
        },
        delete: {
          operationId: 'cancelDispatch',
          summary: 'Cancel a queued/scheduled autonomous AI dispatch or alarm',
          parameters: [
            {
              name: 'dispatch_id',
              in: 'path',
              required: true,
              description: 'The dispatch_id (or alarm_id) to cancel.',
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description: 'Cancelled dispatch and/or linked alarm',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/CancelDispatchResult' },
                },
              },
            },
            '404': {
              description: 'Dispatch job or alarm not found',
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
