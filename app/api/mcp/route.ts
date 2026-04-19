import { AsyncLocalStorage } from 'node:async_hooks';
import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import { FathomClient } from '@/lib/fathom-client';

const apiKeyStore = new AsyncLocalStorage<string>();

function getApiKey(): string | undefined {
  return apiKeyStore.getStore() || process.env.FATHOM_API_KEY;
}

function missingKeyError() {
  return {
    content: [{
      type: 'text' as const,
      text: JSON.stringify({
        error: 'No Fathom API key provided. Pass it as `Authorization: Bearer <key>` header or `?key=<key>` query param.',
      }),
    }],
    isError: true,
  };
}

function formatMeeting(meeting: Awaited<ReturnType<FathomClient['listMeetings']>>['items'][number], includeTranscript = false) {
  return {
    title: meeting.title || meeting.meeting_title,
    date: meeting.scheduled_start_time || meeting.created_at,
    url: meeting.share_url || meeting.url,
    attendees: meeting.calendar_invitees,
    recorded_by: meeting.recorded_by,
    summary: meeting.default_summary,
    action_items: meeting.action_items,
    transcript: includeTranscript ? meeting.transcript : undefined,
  };
}

const mcpHandler = createMcpHandler(
  (server) => {
    server.tool(
      'list_meetings',
      'List Fathom meetings with optional filters. Returns meeting titles, summaries, dates, and participants.',
      {
        calendar_invitees: z.array(z.string()).optional().describe('Filter by attendee email addresses'),
        calendar_invitees_domains: z.array(z.string()).optional().describe('Filter by company domains'),
        created_after: z.string().optional().describe('Filter meetings created after this date (ISO 8601)'),
        created_before: z.string().optional().describe('Filter meetings created before this date (ISO 8601)'),
        include_transcript: z.boolean().optional().default(false).describe('Include meeting transcripts'),
        meeting_type: z.enum(['all', 'internal', 'external']).optional().default('all').describe('Filter by meeting type'),
        recorded_by: z.array(z.string()).optional().describe('Filter by meeting owner email addresses'),
        teams: z.array(z.string()).optional().describe('Filter by team names'),
        limit: z.number().int().positive().max(500).optional().default(50).describe('Maximum number of meetings to return'),
      },
      async (params) => {
        const apiKey = getApiKey();
        if (!apiKey) return missingKeyError();

        const fathomClient = new FathomClient(apiKey);
        const limit = params.limit ?? 50;

        const response = await fathomClient.listMeetings({ ...params, limit });
        const meetings = response.items.slice(0, limit);

        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify({
              total_found: response.items.length,
              showing: meetings.length,
              meetings: meetings.map(m => formatMeeting(m, params.include_transcript)),
              has_more: !!response.next_cursor || response.items.length > limit,
            }, null, 2),
          }],
        };
      },
    );

    server.tool(
      'search_meetings',
      'Search for meetings containing keywords in titles, summaries, or action items. Searches last 30 days only.',
      {
        search_term: z.string().min(1).describe('Search term to find in meeting titles, summaries, or action items'),
      },
      async (params) => {
        const apiKey = getApiKey();
        if (!apiKey) return missingKeyError();

        const fathomClient = new FathomClient(apiKey);
        const meetings = await fathomClient.searchMeetings(params.search_term);

        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify({
              search_term: params.search_term,
              total_found: meetings.length,
              meetings: meetings.map(m => formatMeeting(m)),
            }, null, 2),
          }],
        };
      },
    );
  },
  {
    serverInfo: {
      name: 'mcp-fathom-server',
      version: '1.0.0',
    },
  },
  {
    basePath: '/api',
    maxDuration: 60,
  },
);

function extractApiKey(request: Request): string {
  const auth = request.headers.get('authorization');
  if (auth) {
    const match = auth.match(/^Bearer\s+(.+)$/i);
    if (match) return match[1].trim();
  }
  const url = new URL(request.url);
  return url.searchParams.get('key') ?? '';
}

async function handler(request: Request): Promise<Response> {
  const key = extractApiKey(request);
  return apiKeyStore.run(key, () => mcpHandler(request));
}

export { handler as GET, handler as POST, handler as DELETE };
