# MCP Fathom Server

An MCP (Model Context Protocol) server that integrates with Fathom AI's meeting API, enabling Claude to search and retrieve meeting information through natural language queries.

Works with **claude.ai** (web), **Claude Desktop** (app), and any MCP-compatible client.

![MCP](https://img.shields.io/badge/MCP-Compatible-blue)
![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue)
![Vercel](https://img.shields.io/badge/Vercel-Deployed-black)

## Features

- **Smart Search**: Natural language search across meeting titles, summaries, and action items
- **List Meetings**: Retrieve meetings with filters (attendees, date ranges, teams, domains, etc.)
- **Transcript Support**: Optionally include full meeting transcripts
- **Real-time**: Direct integration with Fathom's API for up-to-date meeting data
- **Dual Mode**: Works as a remote HTTP server (claude.ai) and local stdio server (Claude Desktop)

## Quick Start

**For a detailed step-by-step guide, see [INSTALL.md](INSTALL.md).**

### Option A: Use with claude.ai (Recommended)

No installation required. The server is already deployed and ready to use.

1. **Get your Fathom API key**: Go to [app.fathom.video](https://app.fathom.video) → Settings → API → Generate API Key
2. **Add it to claude.ai**: Go to [claude.ai](https://claude.ai) → Settings → Integrations → Add MCP Server
3. **Use the server URL** `https://mcp-fathom-server.vercel.app/api/mcp` and pass your key via either:
   - **`Authorization: Bearer YOUR_FATHOM_API_KEY` header** (preferred — keys stay out of URLs and logs), or
   - **`?key=YOUR_FATHOM_API_KEY` query param** (legacy, still supported)
4. **Start asking** Claude about your meetings!

> The server returns an error if neither the header nor `?key=` is provided.

### Option B: Use with Claude Desktop

1. Clone and build:
```bash
git clone https://github.com/AleDeclerk/mcp-fathom-server.git
cd mcp-fathom-server
npm install
npm run build:stdio
```

2. Get your [Fathom API key](https://app.fathom.video/settings/api)

3. Add to Claude Desktop config (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):
```json
{
  "mcpServers": {
    "fathom": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-fathom-server/dist/index.js"],
      "env": {
        "FATHOM_API_KEY": "your-api-key-here"
      }
    }
  }
}
```

4. Restart Claude Desktop

## Usage Examples

Once connected, ask Claude natural language questions:

```
"Show me my meetings from today"
"Find meetings about recruiting"
"List external meetings from last week"
"Search for meetings where we discussed product launches"
"List meetings with john@example.com"
"Find meetings with action items about hiring"
"What did we discuss in our Q1 planning meetings?"
```

## Available Tools

### `list_meetings`
Retrieves meetings with optional filters:
- `calendar_invitees` — Filter by attendee emails
- `calendar_invitees_domains` — Filter by company domains
- `created_after` / `created_before` — Date range filters (ISO 8601)
- `meeting_type` — all, internal, or external
- `include_transcript` — Include full transcripts
- `recorded_by` — Filter by meeting owner emails
- `teams` — Filter by team names
- `limit` — Max results (default 50)

### `search_meetings`
Searches meetings by keywords across titles, summaries, and action items:
- `search_term` — The keyword/phrase to search for
- `include_transcript` — Search within transcripts (disabled by default for performance)

Searches the last 30 days by default.

## Architecture

```
mcp-fathom-server/
├── app/api/mcp/route.ts      # HTTP MCP handler (claude.ai, Vercel)
├── lib/
│   ├── fathom-client.ts       # Fathom API client (shared)
│   └── types.ts               # TypeScript interfaces (shared)
├── src/
│   └── index.ts               # Stdio MCP handler (Claude Desktop)
├── next.config.ts             # Next.js config
├── tsconfig.json              # Next.js TypeScript config
├── tsconfig.stdio.json        # Stdio build TypeScript config
└── package.json
```

The server has two entry points:
- **HTTP** (`app/api/mcp/route.ts`): Uses `mcp-handler` for Streamable HTTP transport. Deployed on Vercel for use with claude.ai and any MCP client that supports remote servers. The API key is passed per-request via `Authorization: Bearer <key>` header (preferred) or `?key=<key>` query parameter.
- **Stdio** (`src/index.ts`): Uses `StdioServerTransport` for local use with Claude Desktop. The API key is read from the `FATHOM_API_KEY` environment variable.

Both share the same Fathom API client (`lib/fathom-client.ts`).

## Self-Hosting

To deploy your own instance you need:
- A free [Vercel account](https://vercel.com/signup)
- [Node.js](https://nodejs.org) 18+
- A [Fathom](https://fathom.video) account with an API key

Steps:

1. Fork this repo and clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/mcp-fathom-server.git
   cd mcp-fathom-server
   ```
2. Install dependencies: `npm install`
3. Install the Vercel CLI: `npm i -g vercel`
4. Log in: `vercel login`
5. Link the project: `vercel link`
6. Deploy: `vercel deploy --prod`

Your MCP server URL will be:
```
https://your-project.vercel.app/api/mcp
```

Each user provides their own Fathom API key when connecting — either as an `Authorization: Bearer <key>` header (preferred) or as a `?key=<key>` query parameter. The key is never stored server-side.

## Development

```bash
# HTTP server (Next.js dev)
npm run dev

# Stdio server (Claude Desktop)
npm run dev:stdio

# Build for production
npm run build          # Next.js (HTTP)
npm run build:stdio    # TypeScript (stdio)

# Test with MCP Inspector
npm test
```

## Troubleshooting

- **Server won't start**: Check that `FATHOM_API_KEY` is set (stdio mode) or `?key=` is in the URL (HTTP mode)
- **No results found**: Try broader search terms or check that your API key has the right permissions
- **Rate limiting**: Fathom limits API requests. Wait a moment and try again
- **Claude can't find tools**: Restart Claude Desktop after config changes
- **"Method not found" errors**: Update to the latest version (stub handlers added)

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

Built by [@AleDeclerk](https://github.com/AleDeclerk)
