import { AsyncLocalStorage } from 'node:async_hooks';
import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import { FathomClient } from '@/lib/fathom-client';

// AsyncLocalStorage to pass the per-request API key to tool handlers safely
const apiKeyStore = new AsyncLocalStorage<string>();

function getApiKey(): string | undefined {
  return apiKeyStore.getStore() || process.env.FATHOM_API_KEY;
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
        limit: z.number().optional().default(50).describe('Maximum number of meetings to return'),
      },
      async (params) => {
        const apiKey = getApiKey();
        if (!apiKey) {
          return {
            content: [{ type: 'text' as const, text: JSON.stringify({ error: 'No Fathom API key provided. Add ?key=YOUR_KEY to the server URL.' }) }],
            isError: true,
          };
        }

        const fathomClient = new FathomClient(apiKey);
        const limit = params.limit || 50;
        const { limit: _, ...apiParams } = params;

        const response = await fathomClient.listMeetings(apiParams);
        const meetings = response.items.slice(0, limit);

        const formattedMeetings = meetings.map(meeting => ({
          title: meeting.title || meeting.meeting_title,
          date: meeting.scheduled_start_time || meeting.created_at,
          url: meeting.share_url || meeting.url,
          attendees: meeting.calendar_invitees,
          recorded_by: meeting.recorded_by,
          summary: meeting.default_summary,
          action_items: meeting.action_items,
          transcript: params.include_transcript ? meeting.transcript : undefined,
        }));

        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify({
              total_found: response.items.length,
              showing: meetings.length,
              meetings: formattedMeetings,
              has_more: !!response.next_cursor,
            }, null, 2),
          }],
        };
      },
    );

    server.tool(
      'search_meetings',
      'Search for meetings containing keywords in titles, summaries, or action items. Searches last 30 days only.',
      {
        search_term: z.string().describe('Search term to find in meeting titles, summaries, or action items'),
        include_transcript: z.boolean().optional().default(false).describe('Whether to search within transcripts'),
      },
      async (params) => {
        const apiKey = getApiKey();
        if (!apiKey) {
          return {
            content: [{ type: 'text' as const, text: JSON.stringify({ error: 'No Fathom API key provided. Add ?key=YOUR_KEY to the server URL.' }) }],
            isError: true,
          };
        }

        const fathomClient = new FathomClient(apiKey);
        const meetings = await fathomClient.searchMeetings(params.search_term, params.include_transcript);

        const formattedMeetings = meetings.map(meeting => ({
          title: meeting.title || meeting.meeting_title,
          date: meeting.scheduled_start_time || meeting.created_at,
          url: meeting.share_url || meeting.url,
          attendees: meeting.calendar_invitees,
          recorded_by: meeting.recorded_by,
          summary: meeting.default_summary,
          action_items: meeting.action_items,
          relevance: params.include_transcript && meeting.transcript?.toLowerCase().includes(params.search_term.toLowerCase())
            ? 'Found in transcript'
            : 'Found in title/summary',
        }));

        return {
          content: [{
            type: 'text' as const,
            text: JSON.stringify({
              search_term: params.search_term,
              total_found: meetings.length,
              meetings: formattedMeetings,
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

// Wrapper: extract API key from ?key= query param and store per-request
async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const key = url.searchParams.get('key') || '';
  return apiKeyStore.run(key, () => mcpHandler(request));
}

export { handler as GET, handler as POST, handler as DELETE };
