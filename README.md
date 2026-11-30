# n8n-nodes-cadenzova

[n8n](https://n8n.io) community nodes for [Cadenzova](https://www.cadenzova.com): schedule and publish
social posts to Instagram, Pinterest, TikTok, X, LinkedIn, Bluesky and YouTube Shorts from any workflow,
manage products and media, read results, and start workflows when a post publishes or fails.

## Install

In n8n: **Settings → Community Nodes → Install**, enter `n8n-nodes-cadenzova`.
Self-hosted from the command line: `npm install n8n-nodes-cadenzova` in `~/.n8n/nodes`, then restart n8n.

## Credentials

1. In Cadenzova open **More → AI agents → API keys** and create a key (starts with `cdz_sk_`).
2. Pick its level: *Read only*, *Draft and approve* (posts wait for your approval in Cadenzova) or
   *Autopilot* (posts are scheduled straight away; paid plans and the trial).
3. In n8n add a **Cadenzova API** credential and paste the key. Leave the base URL as is.

## Nodes

### Cadenzova

| Resource | Operations |
|---|---|
| Brand | Get Many, Get Brief, List Channels, Get Calendar |
| Post | Create (next free slot, at a time, now or draft), Create Many (up to 30), Validate, Get, Update, Move, Delete |
| Media | Import From URL, Upload Binary, Generate Image, Search |
| Product | Get Many, Get, Create, Import From URL (Shopify, WooCommerce and most shops), Update |
| Analytics | Get Performance, Get Post Results, Get Best Times |
| Job | Get (images and videos are made in the background) |
| Tool | Run any Cadenzova tool by name with JSON arguments ([full list](https://mcp.cadenzova.com/v1/docs)) |

The node can also be used as a tool by n8n's AI Agent.

A typical flow: **RSS / Google Sheets / Shopify trigger → Media: Import From URL → Post: Create**.
Carousels: pass several asset IDs, comma separated.

### Cadenzova Trigger

Starts a workflow on `post.published`, `post.failed`, `post.held`, `post.approved` or `post.rejected`.
Activating the workflow registers its webhook in Cadenzova; deactivating removes it. Every delivery is
checked against its `X-Cadenzova-Signature` (HMAC-SHA256, 5-minute window). Webhooks need a paid plan
or the trial, and an API key at *Draft and approve* or higher.

## Limits

Calls count toward the API key's rate limit and daily credit limit, set on the AI agents page.
Errors come back as n8n errors with Cadenzova's message (for example a plan limit with an upgrade link).

## Development

```bash
npm install
npm test        # builds, then runs test/smoke.js against a fake n8n context
```

## Licence

MIT
