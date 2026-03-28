# Installation Guide — MCP Fathom Server

This guide will walk you through connecting the Fathom MCP Server to Claude so you can ask questions about your meetings using natural language.

## Prerequisites

- A [Fathom](https://fathom.video) account with an API key
- For **Option A** (claude.ai): Just a web browser
- For **Option B** (Claude Desktop): [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 18+ installed

There are two ways to use this server:

- **Option A: claude.ai (web)** — Easiest, no installation needed
- **Option B: Claude Desktop (app)** — Runs locally on your computer

---

## Option A: Use with claude.ai (Recommended)

This is the easiest method. No installation required — the server is already running in the cloud.

### Step 1: Get your Fathom API key

1. Go to [https://app.fathom.video](https://app.fathom.video) and log in
2. Click on your profile icon (bottom-left corner)
3. Go to **Settings**
4. Click on **API** in the sidebar
5. Click **Generate API Key**
6. Copy the key — you'll need it in the next step

### Step 2: Build your personal URL

Take the server URL and add your API key at the end, like this:

```
https://mcp-fathom-server.vercel.app/api/mcp?key=YOUR_API_KEY_HERE
```

For example, if your key is `fthm_abc123`, your URL would be:

```
https://mcp-fathom-server.vercel.app/api/mcp?key=fthm_abc123
```

> **Important**: The `?key=` parameter is required. Without it, the server will return an error.

### Step 3: Add it to claude.ai

1. Go to [https://claude.ai](https://claude.ai) and log in
2. Click your profile icon in the bottom-left corner
3. Click **Settings**
4. Find **Integrations** (or **MCP Servers**)
5. Click **Add Integration** or **Add MCP Server**
6. In the URL field, paste **your personal URL** from Step 2
7. Give it a name like **Fathom Meetings**
8. Click **Save** or **Add**

### Step 4: Start using it

Open a new chat on claude.ai and try asking:

- "Show me my recent meetings"
- "Find meetings about recruiting"
- "List meetings I had with people from google.com"
- "Search for meetings with action items about hiring"

Claude will automatically use Fathom to find your meeting data.

---

## Option B: Use with Claude Desktop

This method runs the server locally on your computer using your own Fathom API key.

### Step 1: Get your Fathom API key

1. Go to [https://app.fathom.video](https://app.fathom.video) and log in
2. Click on your profile icon (bottom-left corner)
3. Go to **Settings**
4. Click on **API** in the sidebar
5. Click **Generate API Key**
6. Copy the key and save it somewhere — you'll need it in Step 4

### Step 2: Install Node.js

If you don't have Node.js installed:

1. Go to [https://nodejs.org](https://nodejs.org)
2. Download the **LTS** version (the big green button)
3. Run the installer and follow the steps
4. To verify it worked, open your terminal and type:
   ```bash
   node --version
   ```
   You should see something like `v20.x.x` or higher.

### Step 3: Download the server

Open your terminal and run these commands one by one:

```bash
git clone https://github.com/AleDeclerk/mcp-fathom-server.git
```

```bash
cd mcp-fathom-server
```

```bash
npm install
```

```bash
npm run build:stdio
```

If everything went well, you should see no errors.

### Step 4: Find the full path to the server

You'll need the full path to the built server file. Run this command:

**On Mac/Linux:**
```bash
echo "$(pwd)/dist/index.js"
```

**On Windows (PowerShell):**
```powershell
Write-Output "$((Get-Location).Path)\dist\index.js"
```

Copy the path that appears — you'll need it in the next step.

### Step 5: Configure Claude Desktop

1. Open Claude Desktop
2. Go to **Settings** (click the gear icon or use Cmd+, on Mac)
3. Click on **Developer** in the sidebar
4. Click **Edit Config** to open the configuration file

If the file is empty or doesn't exist, paste this (replace the two placeholders):

```json
{
  "mcpServers": {
    "fathom": {
      "command": "node",
      "args": ["PASTE_YOUR_PATH_HERE"],
      "env": {
        "FATHOM_API_KEY": "PASTE_YOUR_API_KEY_HERE"
      }
    }
  }
}
```

**Example** (Mac):
```json
{
  "mcpServers": {
    "fathom": {
      "command": "node",
      "args": ["/Users/john/mcp-fathom-server/dist/index.js"],
      "env": {
        "FATHOM_API_KEY": "fthm_abc123def456"
      }
    }
  }
}
```

If you already have other MCP servers configured, add the `"fathom"` block inside the existing `"mcpServers"` object.

### Step 6: Restart Claude Desktop

Close Claude Desktop completely and reopen it. This is required for the new configuration to take effect.

### Step 7: Verify it works

1. Open a new conversation in Claude Desktop
2. Look for a small hammer icon (tools) — it should show "fathom" as available
3. Ask Claude: **"Show me my recent meetings"**
4. Claude should respond with your Fathom meeting data

---

## Troubleshooting

### "Server won't start" or "Connection failed"

- Make sure the path in your config is correct (no typos)
- Make sure you ran `npm run build:stdio` successfully
- Check that your Fathom API key is valid

### "No meetings found"

- Your API key might not have the right permissions
- Try a broader query like "list all meetings"
- Check that you have meetings recorded in Fathom

### "Claude can't see the Fathom tools"

- Make sure you restarted Claude Desktop after editing the config
- Check that your JSON config has no syntax errors (use [jsonlint.com](https://jsonlint.com) to validate)

### "Rate limit exceeded"

- Fathom limits API requests. Wait a minute and try again
- Avoid requesting too many meetings at once

### Need more help?

Open an issue at [github.com/AleDeclerk/mcp-fathom-server/issues](https://github.com/AleDeclerk/mcp-fathom-server/issues)
