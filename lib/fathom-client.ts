import axios, { AxiosInstance, AxiosError } from 'axios';
import { FathomListMeetingsParams, FathomListMeetingsResponse, FathomMeeting } from './types';

const MAX_PAGES = 20; // Safety limit to avoid infinite loops

export class FathomClient {
  private client: AxiosInstance;
  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error('Fathom API key is required');
    }

    this.apiKey = apiKey;
    this.client = axios.create({
      baseURL: 'https://api.fathom.ai/external/v1',
      headers: {
        'X-Api-Key': apiKey,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });
  }

  /**
   * Fetch a single page of meetings from the Fathom API.
   */
  async listMeetingsPage(params?: FathomListMeetingsParams): Promise<FathomListMeetingsResponse> {
    try {
      const response = await this.client.get<FathomListMeetingsResponse>('/meetings', {
        params: this.formatParams(params)
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  /**
   * Fetch ALL meetings by following pagination cursors automatically.
   * Returns all items across all pages.
   */
  async listMeetings(params?: FathomListMeetingsParams): Promise<FathomListMeetingsResponse> {
    const allItems: FathomMeeting[] = [];
    let cursor: string | undefined = params?.cursor;
    let pages = 0;

    do {
      const response = await this.listMeetingsPage({ ...params, cursor });
      allItems.push(...response.items);
      cursor = response.next_cursor;
      pages++;
    } while (cursor && pages < MAX_PAGES);

    return {
      items: allItems,
      limit: allItems.length,
      next_cursor: cursor, // only set if we hit MAX_PAGES
    };
  }

  async searchMeetings(searchTerm: string, includeTranscript: boolean = false): Promise<FathomMeeting[]> {
    // Fetch ALL meetings from the last 30 days (auto-paginates)
    const response = await this.listMeetings({
      include_transcript: false,
      created_after: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    });

    const searchLower = searchTerm.toLowerCase();
    const filteredMeetings = response.items.filter(meeting => {
      const titleMatch = meeting.title?.toLowerCase().includes(searchLower) ||
                        meeting.meeting_title?.toLowerCase().includes(searchLower);
      const summaryMatch = meeting.default_summary?.toLowerCase().includes(searchLower);
      const actionItemsMatch = meeting.action_items?.some(item =>
        typeof item === 'string' && item.toLowerCase().includes(searchLower)
      );

      return titleMatch || summaryMatch || actionItemsMatch;
    });

    return filteredMeetings;
  }

  private formatParams(params?: FathomListMeetingsParams): Record<string, any> {
    if (!params) return {};

    const formatted: Record<string, any> = {};

    if (params.calendar_invitees?.length) {
      formatted['calendar_invitees[]'] = params.calendar_invitees;
    }
    if (params.calendar_invitees_domains?.length) {
      formatted['calendar_invitees_domains[]'] = params.calendar_invitees_domains;
    }
    if (params.recorded_by?.length) {
      formatted['recorded_by[]'] = params.recorded_by;
    }
    if (params.teams?.length) {
      formatted['teams[]'] = params.teams;
    }

    Object.entries(params).forEach(([key, value]) => {
      if (!key.includes('calendar_invitees') && !key.includes('recorded_by') && !key.includes('teams') && value !== undefined) {
        formatted[key] = value;
      }
    });

    return formatted;
  }

  private handleError(error: unknown): Error {
    if (error instanceof AxiosError) {
      if (error.response?.status === 429) {
        return new Error('Rate limit exceeded. Please try again later.');
      }
      if (error.response?.status === 401) {
        return new Error('Invalid API key. Please check your Fathom API key.');
      }
      if (error.response?.data?.message) {
        return new Error(`Fathom API error: ${error.response.data.message}`);
      }
    }

    return error instanceof Error ? error : new Error('Unknown error occurred');
  }
}
