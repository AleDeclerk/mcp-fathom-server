import axios, { AxiosInstance, AxiosError } from 'axios';
import { FathomListMeetingsParams, FathomListMeetingsResponse, FathomMeeting } from './types.js';

const MAX_PAGES = 20;

export class FathomClient {
  private client: AxiosInstance;

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error('Fathom API key is required');
    }

    this.client = axios.create({
      baseURL: 'https://api.fathom.ai/external/v1',
      headers: {
        'X-Api-Key': apiKey,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  /** Fetch a single page from Fathom. */
  async listMeetingsPage(params?: FathomListMeetingsParams): Promise<FathomListMeetingsResponse> {
    try {
      const response = await this.client.get<FathomListMeetingsResponse>('/meetings', {
        params: this.formatParams(params),
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  /**
   * Auto-paginate up to MAX_PAGES. If `params.limit` is set, stops as soon as
   * we've collected enough items (avoids fetching pages we'd discard).
   */
  async listMeetings(params?: FathomListMeetingsParams): Promise<FathomListMeetingsResponse> {
    const softLimit = params?.limit;
    const { limit: _limit, cursor: startCursor, ...pageParams } = params ?? {};

    const allItems: FathomMeeting[] = [];
    let cursor: string | undefined = startCursor;
    let pages = 0;

    do {
      const response = await this.listMeetingsPage({ ...pageParams, cursor });
      allItems.push(...response.items);
      cursor = response.next_cursor;
      pages++;
      if (softLimit !== undefined && allItems.length >= softLimit) break;
    } while (cursor && pages < MAX_PAGES);

    return {
      items: allItems,
      limit: allItems.length,
      next_cursor: cursor,
    };
  }

  /**
   * Keyword search across title/summary/action_items in the last 30 days.
   * The Fathom API has no native search endpoint; this filters client-side.
   */
  async searchMeetings(searchTerm: string): Promise<FathomMeeting[]> {
    const response = await this.listMeetings({
      include_transcript: false,
      created_after: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    });

    const q = searchTerm.toLowerCase();
    return response.items.filter((meeting: FathomMeeting) => {
      if (meeting.title?.toLowerCase().includes(q)) return true;
      if (meeting.meeting_title?.toLowerCase().includes(q)) return true;
      if (meeting.default_summary?.toLowerCase().includes(q)) return true;
      return meeting.action_items?.some((item: unknown) => {
        if (typeof item === 'string') return item.toLowerCase().includes(q);
        if (item && typeof item === 'object') return JSON.stringify(item).toLowerCase().includes(q);
        return false;
      }) ?? false;
    });
  }

  private formatParams(params?: FathomListMeetingsParams): Record<string, unknown> {
    if (!params) return {};

    const arrayKeys = ['calendar_invitees', 'calendar_invitees_domains', 'recorded_by', 'teams'] as const;
    const formatted: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || key === 'limit') continue;
      if ((arrayKeys as readonly string[]).includes(key)) {
        if (Array.isArray(value) && value.length) formatted[`${key}[]`] = value;
      } else {
        formatted[key] = value;
      }
    }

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
