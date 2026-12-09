# DevLog Publisher

An MCP server that turns your real GitHub work into a Dev.to blog post, from one chat message.

Built with the NitroStack TypeScript SDK for the NitroStack x Quad AI buildathon.

- Original products: GitHub (read) and Dev.to (write)
- Workflow improved: "I built things this week" to "a published public post", without copying commits into a blog editor by hand

Live MCP server: https://devlog-publisher-6b19617d-abhishek-kumar-quadai.app.nitrocloud.ai
(MCP endpoint: add `/mcp` at the end. Health check: `/mcp/health`)

## The problem

Students and early developers build all week but never write about it, so there is no public proof of their work. Writing a post means opening GitHub, copying commit messages, writing a draft and pasting it into a blog editor. Most people skip it.

## What it does

You tell the AI: "Look at my GitHub activity for the last 7 days and write a Dev.to draft."

1. The AI calls `get_recent_activity` and reads your real public commits from GitHub.
2. The AI writes the post using those real facts.
3. The AI calls `create_devto_draft`. A draft appears in your Dev.to dashboard.
4. When you say "publish it", the AI calls `publish_article` and you get the public link.

Why MCP: the AI decides what is worth writing, and the tools read live GitHub data and write to a real Dev.to account. Without MCP you would copy and paste between three places by hand.

## Tools

| Tool | What it does | Needs key |
| --- | --- | --- |
| `get_recent_activity(username, days)` | Reads a user's public repos and commit messages from the last N days (skips forks) | No |
| `create_devto_draft(title, body_markdown, tags)` | Creates a DRAFT article on Dev.to. Never publishes | Yes |
| `publish_article(id)` | Publishes an existing draft. Only when the user clearly asks | Yes |
| `get_article_stats(id)` | Returns views, reactions and comments of one article | Yes |

Note: GitHub's public events feed no longer includes commit messages, so the server reads each repo's commits endpoint instead.

## Setup

Requirements: Node.js 20 or newer, npm, a free Dev.to account.

```bash
git clone https://github.com/abhishek1815/devlog-publisher.git
cd devlog-publisher
npm install
cp .env.example .env
```

On Windows use `copy .env.example .env`.

Open `.env` and set your Dev.to API key (Dev.to, Settings, Extensions, "Generate API key"):

```
DEVTO_API_KEY=your_key_here
```

Never commit `.env`. It is listed in `.gitignore`.

Run locally:

```bash
npm run dev     # STDIO mode, for NitroStudio
npm start       # builds and serves HTTP at http://localhost:3000/mcp
```

## Deploy on NitroCloud

1. Push this repo to GitHub.
2. In NitroCloud, create an app, then link the repo under Deployments with auto-deploy.
3. Add the environment variable `DEVTO_API_KEY` in the dashboard, then deploy again.
4. Open `/mcp/health` on your app URL to check it is running.

## Architecture

```
You (chat) -> AI client (NitroChat / ChatGPT / Claude)
                 |  MCP over HTTP
                 v
        DevLog Publisher (NitroStack SDK, NitroCloud)
          |                         |
          v                         v
   GitHub REST API             Dev.to (Forem) API
   (read commits)              (write drafts, publish)
```

Code lives in `src/devlog/`: `devlog.tools.ts` has the four tools and `devlog.module.ts` registers them in `src/app.module.ts`.

## Example prompts

- "Use get_recent_activity for GitHub user abhishek1815 for the last 7 days and summarize what I worked on."
- "Read my GitHub activity for abhishek1815 for the last 7 days, write a short Dev.to blog post with real details from the commits, and create it as a draft. Do not publish it."
- "Publish the draft with id 5223756."

## Safety choices

- Drafts first: `create_devto_draft` always creates an unpublished draft. Publishing is a separate tool.
- The API key is only read from environment variables. It is never in the code or the repo.
- Only public GitHub data is read.

## Limits

- GitHub allows 60 unauthenticated API requests per hour per IP. Heavy use may hit this.
- The AI client writes the article text. The tools only fetch facts and publish.

## Built with

NitroStack TypeScript SDK, NitroStudio (testing), NitroCloud (hosting), GitHub REST API, Dev.to (Forem) API.
