import { ToolDecorator as Tool, ExecutionContext, z } from '@nitrostack/core';

const DEVTO_BASE = 'https://dev.to/api';

// Headers for Dev.to

function devtoHeaders(): Record<string, string> | null {
    const key = process.env.DEVTO_API_KEY;
    if (!key) return null;
    return {
        'api-key': key,
        'Accept': 'application/vnd.forem.api-v1+json',
        'Content-Type': 'application/json',
        'User-Agent': 'devlog-publisher',
    };
}


// Dev.to tags

function cleanTags(tags: string[] | undefined): string[] {
    return (tags || [])
        .map((t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, ''))
        .filter((t: string) => t.length > 0)
        .slice(0, 4);
}

export class DevlogTools {

    // TOOL 1: read real public commits from GitHub

    @Tool({
        name: 'get_recent_activity',
        description:
            'Read a GitHub user public commits from the last N days. Use this first to get real facts before writing a blog post.',
        inputSchema: z.object({
            username: z.string().describe('GitHub username'),
            days: z.number().default(7).describe('How many days back to look'),
        }),
    })

    async getRecentActivity(input: any, _ctx: ExecutionContext){

        const username: string = input.username;
        const days: number = input.days ?? 7;

        const url = `https://api.github.com/users/${username}/events/public?per_page=100`;
        const res = await fetch(url, { headers: { 'User-Agent': 'devlog-publisher' } });

        if (!res.ok) {
            return { error: 'GitHub error ' + res.status, hint: 'Check the username or try again later (rate limit).' };
        }
        const events: any = await res.json();

        const since = Date.now() - days * 24 * 60 * 60 * 1000;
        const pushes = (events as any[]).filter(
            (e: any) => e.type === 'PushEvent' && new Date(e.created_at).getTime() >= since
        );

        const repoNames = Array.from(new Set(pushes.map((e: any) => e.repo.name as string))).slice(0, 5);
        const repos: any[] = [];
       
        for (const name of repoNames) {
            const r = await fetch(
                `https://api.github.com/repos/${name}/commits?per_page=10`,
                { headers: { 'User-Agent': 'devlog-publisher' } }
            );
            if (!r.ok) continue;
            const list: any = await r.json();
            const commits = (list as any[]).map((c: any) => c.commit.message.split('\n')[0]);
            repos.push({ name, commitCount: commits.length, commits });
        }

        // return { username, days, totalRepos: repos.length, repos };
        return { version: 'v2', username, days, totalRepos: repos.length, repos };
    }



    // TOOL 2: create a DRAFT on Dev.to 

    @Tool({
        name: 'create_devto_draft',
        description:
            'Create a DRAFT article on Dev.to from markdown. It is NOT public until publish_article is called.',
        inputSchema: z.object({
            title: z.string().describe('Article title'),
            body_markdown: z.string().describe('Full article body in markdown'),
            tags: z.array(z.string()).default([]).describe('Up to 4 tags'),
        }),
    })

    async createDevtoDraft(input: any, _ctx: ExecutionContext) {
        const headers = devtoHeaders();
        if (!headers) {
            return { error: 'DEVTO_API_KEY is missing. Add it to .env (or NitroCloud env vars) and restart.' };
        }

        const res = await fetch(`${DEVTO_BASE}/articles`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                article: {
                    title: input.title,
                    body_markdown: input.body_markdown,
                    published: false,
                    tags: cleanTags(input.tags),
                },
            }),
        });

        const text = await res.text();
        if (!res.ok) {
            return { error: 'Dev.to error ' + res.status, details: text.slice(0, 500) };
        }
        const data: any = JSON.parse(text);
        return {
            id: data.id,
            url: data.url,
            published: data.published,
            note: 'Draft created. Check https://dev.to/dashboard',
        };
    }


    // TOOL 3: publish a draft

    @Tool({
        name: 'publish_article',
        description:
            'Publish an existing Dev.to draft by id, making it public. Only call this when the user clearly asks to publish.',
        inputSchema: z.object({
            id: z.number().describe('Dev.to article id returned by create_devto_draft'),
        }),
    })


    async publishArticle(input: any, _ctx: ExecutionContext){
        
        const headers = devtoHeaders();
        
        if (!headers) {
            return { error: 'DEVTO_API_KEY is missing. Add it to .env (or NitroCloud env vars) and restart.' };
        }

        const res = await fetch(`${DEVTO_BASE}/articles/${input.id}`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({ article: { published: true } }),
        });

        const text = await res.text();
        if (!res.ok) {
            return { error: 'Dev.to error ' + res.status, details: text.slice(0, 500) };
        }
        const data: any = JSON.parse(text);
        return { id: data.id, url: data.url, published: data.published };
    }


    // TOOL 4: stats for one article

    @Tool({
        name: 'get_article_stats',
        description: 'Get views, reactions and comments for one of your Dev.to articles by id.',
        inputSchema: z.object({
            id: z.number().describe('Dev.to article id'),
        }),
    })
    async getArticleStats(input: any, _ctx: ExecutionContext) {
        const headers = devtoHeaders();
        if (!headers) {
            return { error: 'DEVTO_API_KEY is missing. Add it to .env (or NitroCloud env vars) and restart.' };
        }

        const res = await fetch(`${DEVTO_BASE}/articles/me/all?per_page=100`, { headers });
        
        if (!res.ok) {
            return { error: 'Dev.to error ' + res.status };
        }
        
        const list: any = await res.json();
        const a = (list as any[]).find((x: any) => x.id === input.id);

        if (!a) {
            return { error: 'Article id not found in your account', id: input.id };
        }

        return {
            id: a.id,
            title: a.title,
            url: a.url,
            published: a.published,
            views: a.page_views_count ?? 0,
            reactions: a.public_reactions_count ?? 0,
            comments: a.comments_count ?? 0,
        };
    }
}
