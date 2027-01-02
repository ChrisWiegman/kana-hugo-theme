/**
 * Read-only agent endpoints for a site built with this theme, run as a
 * Cloudflare Worker in front of the site's static assets:
 *
 * - /mcp: an MCP server (Streamable HTTP, stateless, JSON responses) with
 *   search_site, list_recent_posts, and get_page tools. Its card is also
 *   served at /mcp/server-card.
 * - /a2a: an A2A agent (JSON-RPC binding, protocol 1.0 and 0.3, stateless)
 *   with search, recent, and read skills. Every message gets an immediate
 *   reply; no tasks are stored. Its card is the "agentcard" output at
 *   /.well-known/agent-card.json.
 * - /.well-known/search?q={query}: Search for Agents. Returns search results
 *   as Markdown. It also takes a QUERY request with the query as a
 *   text/plain body, which its Accept-Query header advertises.
 *
 * Route only those paths to the Worker (assets.run_worker_first); everything
 * else is served as static files without invoking it.
 *
 * Both read the files Hugo already publishes: the JSON search index
 * (/index.json) and each page's Markdown version (index.md).
 *
 * Requires an assets binding named ASSETS.
 */

const INDEX_PATH = '/index.json';
const MCP_CARD_PATH = '/.well-known/mcp/server-card.json';
const MCP_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const A2A_PROTOCOL_VERSIONS = ['1.0', '0.3'];
const MAX_RESULTS = 50;
const DEFAULT_RESULTS = 10;

const CORS_HEADERS = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, A2A-Version, A2A-Extensions, If-None-Match',
	'Access-Control-Expose-Headers': 'ETag',
};

/* ---------- Shared: reading the site ---------- */

class UserError extends Error {}

async function asset(env, origin, path) {
	const response = await env.ASSETS.fetch(new Request(new URL(path, origin)));

	return response.ok ? response : null;
}

async function loadIndex(env, origin) {
	const response = await asset(env, origin, INDEX_PATH);

	const index = response && await response.json().catch(() => null);

	if (!Array.isArray(index)) throw new UserError('The site\'s search index is unavailable.');

	return index;
}

function clampLimit(limit) {
	const value = Math.floor(Number(limit));

	return value > 0 ? Math.min(value, MAX_RESULTS) : DEFAULT_RESULTS;
}

// Lowercase, with curly quotes made straight, since Hugo curls the ones in page text.
function normalize(value) {
	return String(value ?? '').toLowerCase().replace(/[\u2018\u2019]/g, '\'').replace(/[\u201c\u201d]/g, '"');
}

// Tags and categories can be numbers (2026), a single value, or missing.
function list(values) {
	return [values ?? []].flat().map(String);
}

function parseUrl(value, origin) {
	try {
		const url = new URL(value, origin);

		// Throws on a stray %, which the asset server can't look up.
		decodeURIComponent(url.pathname);

		return url;
	} catch {
		return null;
	}
}

function markdownPath(pathname) {
	if (pathname.endsWith('.html')) return pathname.replace(/html$/, 'md');

	return pathname.endsWith('.md') ? pathname : pathname.replace(/\/?$/, '/') + 'index.md';
}

function describe(page, origin) {
	const url = new URL(page.permalink, origin);

	return {
		title: page.title,
		url: url.href,
		markdownUrl: new URL(markdownPath(url.pathname), origin).href,
		date: page.date,
		tags: list(page.tags),
		excerpt: page.contents,
	};
}

// Words that say nothing about what a question is asking for.
const STOP_WORDS = new Set('a about an and are at by can did do does for from how i in is it of on or that the this to was what what\'s when where which who why with you your'.split(' '));

// The words to search for, without the punctuation around them ("C++" and "C#" stay whole).
function searchWords(needle) {
	const words = needle.split(/\s+/)
		.map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, ''))
		.filter(Boolean);
	const useful = words.filter((word) => !STOP_WORDS.has(word));

	return [...new Set(useful.length ? useful : words)];
}

// How well a page matches: a share for each word found at the start of one of
// its words, plus a bonus when the whole query appears as written.
function scorePage(page, needle, words) {
	const fields = [
		[0.8, page.title],
		[0.5, page.contents],
		[0.3, list(page.tags).join('\n')],
		[0.3, list(page.categories).join('\n')],
	];
	let score = 0;

	for (const [weight, value] of fields) {
		const text = normalize(value);
		const spaced = ` ${text.replace(/[^\p{L}\p{N}+#']+/gu, ' ')}`;
		const found = words.filter((word) => spaced.includes(` ${word}`)).length;

		if (words.length) score += weight * found / words.length;

		if (text.includes(needle)) score += weight;
	}

	return score;
}

async function searchSite(env, origin, query, limit) {
	// Quotes around a phrase aren't part of it.
	const needle = normalize(query).replace(/^["\s]+|["\s]+$/g, '').replace(/\s+/g, ' ');

	if (!needle) throw new UserError('Give a word or phrase to search for.');

	const words = searchWords(needle);

	return (await loadIndex(env, origin))
		.map((page) => ({ page, score: scorePage(page, needle, words) }))
		.filter(({ score }) => score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, clampLimit(limit))
		.map(({ page }) => describe(page, origin));
}

async function recentPosts(env, origin, limit) {
	const pages = (await loadIndex(env, origin))
		.filter((page) => page.kind !== 'page' && page.date && !Number.isNaN(Date.parse(page.date)))
		.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

	return pages.slice(0, clampLimit(limit)).map((page) => describe(page, origin));
}

async function readPage(env, origin, url) {
	const address = String(url ?? '').trim();

	if (!address) throw new UserError('Give the URL or path of the page to read.');

	const target = parseUrl(address, origin);

	if (!target) throw new UserError('That isn\'t a valid URL or path.');

	if (target.origin !== origin) throw new UserError(`Only pages on ${origin} can be read.`);

	const response = await asset(env, origin, markdownPath(target.pathname));

	if (!response) throw new UserError(`No page found at ${target.pathname}.`);

	return response.text();
}

/* ---------- Shared: HTTP and JSON-RPC ---------- */

function json(body, status = 200, headers = {}) {
	return new Response(body === null ? null : JSON.stringify(body), {
		status,
		headers: {
			...CORS_HEADERS,
			...(body === null ? {} : { 'Content-Type': 'application/json' }),
			...headers,
		},
	});
}

function rpcError(id, code, message) {
	return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function isRpc(message) {
	return message && message.jsonrpc === '2.0' && typeof message.method === 'string';
}

async function handleRpc(request, handle) {
	if (request.method === 'OPTIONS') return json(null, 204);

	if (request.method !== 'POST') {
		// Neither endpoint offers an SSE stream.
		return json(rpcError(null, -32000, 'Method not allowed'), 405, { Allow: 'POST, OPTIONS' });
	}

	let body;

	try {
		body = await request.json();
	} catch {
		return json(rpcError(null, -32700, 'Parse error'), 400);
	}

	try {
		if (Array.isArray(body)) {
			if (!body.length) return json(rpcError(null, -32600, 'Invalid request'), 400);

			// One failing call gets its own error; the others are still answered.
			const replies = (await Promise.all(body.map((message) => handle(message)
				.catch(() => rpcError(message?.id, -32603, 'Internal error'))))).filter(Boolean);

			return replies.length ? json(replies) : json(null, 202);
		}

		const reply = await handle(body);

		return reply ? json(reply) : json(null, 202);
	} catch {
		return json(rpcError(body?.id, -32603, 'Internal error'), 500);
	}
}

/* ---------- MCP ---------- */

const MCP_TOOLS = [
	{
		name: 'search_site',
		title: 'Search the site',
		description: 'Search posts and pages whose title, text, tags, or categories contain a word or phrase. Returns the best matches with their URLs, dates, tags, and an excerpt.',
		inputSchema: {
			type: 'object',
			properties: {
				query: { type: 'string', description: 'The word or phrase to search for.' },
				limit: { type: 'integer', minimum: 1, maximum: MAX_RESULTS, description: 'The most results to return (default 10).' },
			},
			required: ['query'],
		},
		annotations: { readOnlyHint: true, openWorldHint: false },
	},
	{
		name: 'list_recent_posts',
		title: 'List recent posts',
		description: 'List the most recently published posts, newest first, with their URLs, dates, tags, and an excerpt.',
		inputSchema: {
			type: 'object',
			properties: {
				limit: { type: 'integer', minimum: 1, maximum: MAX_RESULTS, description: 'How many to return (default 10).' },
			},
		},
		annotations: { readOnlyHint: true, openWorldHint: false },
	},
	{
		name: 'get_page',
		title: 'Read a page',
		description: 'Get the full text of a page on the site as Markdown, with front matter giving its title, canonical URL, dates, and tags. Quote or summarize it with a link to that URL.',
		inputSchema: {
			type: 'object',
			properties: {
				url: { type: 'string', description: 'The page\'s URL or path, for example one returned by search_site.' },
			},
			required: ['url'],
		},
		annotations: { readOnlyHint: true, openWorldHint: false },
	},
];

function toolResult(structuredContent) {
	return {
		content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
		structuredContent,
	};
}

const mcpTools = {
	async search_site({ query, limit }, env, origin) {
		return toolResult({ results: await searchSite(env, origin, query, limit) });
	},

	async list_recent_posts({ limit }, env, origin) {
		return toolResult({ results: await recentPosts(env, origin, limit) });
	},

	async get_page({ url }, env, origin) {
		return { content: [{ type: 'text', text: await readPage(env, origin, url) }] };
	},
};

async function handleMcpMessage(message, env, origin) {
	if (!isRpc(message)) return rpcError(message?.id, -32600, 'Invalid request');

	const { id, method } = message;
	const params = message.params ?? {};

	// Notifications (no id) get no response.
	if (id === undefined) return null;

	switch (method) {
		case 'initialize': {
			const response = await asset(env, origin, MCP_CARD_PATH);
			const card = (response && await response.json().catch(() => null)) || {};
			const requested = params.protocolVersion;

			return {
				jsonrpc: '2.0',
				id,
				result: {
					protocolVersion: MCP_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_PROTOCOL_VERSIONS[0],
					capabilities: { tools: { listChanged: false } },
					serverInfo: {
						name: card.name || new URL(origin).hostname,
						title: card.title,
						version: card.version || '1.0.0',
						websiteUrl: card.websiteUrl,
					},
					instructions: card.description,
				},
			};
		}

		case 'ping':
			return { jsonrpc: '2.0', id, result: {} };

		case 'tools/list':
			return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };

		case 'tools/call': {
			const tool = Object.hasOwn(mcpTools, params.name) ? mcpTools[params.name] : null;

			if (!tool) return rpcError(id, -32602, `Unknown tool: ${params.name}`);

			try {
				return { jsonrpc: '2.0', id, result: await tool(params.arguments || {}, env, origin) };
			} catch (error) {
				if (!(error instanceof UserError)) throw error;

				return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: error.message }], isError: true } };
			}
		}

		default:
			return rpcError(id, -32601, `Method not found: ${method}`);
	}
}

async function handleMcpCard(request, env, origin) {
	if (request.method === 'OPTIONS') return json(null, 204);

	if (request.method !== 'GET' && request.method !== 'HEAD') {
		return json(null, 405, { Allow: 'GET, HEAD, OPTIONS' });
	}

	const response = await asset(env, origin, MCP_CARD_PATH);

	if (!response) return json({ error: 'Not found' }, 404);

	const headers = new Headers(response.headers);

	for (const [name, value] of Object.entries(CORS_HEADERS)) headers.set(name, value);

	headers.set('Content-Type', 'application/mcp-server-card+json');
	headers.set('Cache-Control', 'public, max-age=3600');
	headers.delete('Link');

	return new Response(request.method === 'HEAD' ? null : response.body, { status: 200, headers });
}

/* ---------- A2A ---------- */

const A2A_SKILLS = ['search', 'recent', 'read'];

// Versions 1.0 and 0.3 name methods, roles, and parts differently.
const A2A_METHODS = {
	'1.0': { send: 'SendMessage', stream: 'SendStreamingMessage', list: 'ListTasks', tasks: ['GetTask', 'CancelTask', 'SubscribeToTask'] },
	'0.3': { send: 'message/send', stream: 'message/stream', tasks: ['tasks/get', 'tasks/cancel', 'tasks/resubscribe'] },
};

// Clients that send no A2A-Version header are 0.3 clients (spec 3.6.1).
function a2aVersion(request) {
	const header = (request.headers.get('A2A-Version') || '').trim();

	if (!header) return '0.3';

	const [major, minor = '0'] = header.split('.');

	return `${major}.${minor}`;
}

function messageText(message) {
	return message.parts
		.filter((part) => typeof part?.text === 'string')
		.map((part) => part.text)
		.join('\n')
		.trim();
}

function messageData(message) {
	const part = message.parts.find((p) => p?.data && typeof p.data === 'object');

	return part ? part.data : {};
}

// A message that only asks for the newest posts. "New York" or "latest hugo release" is a search.
const RECENT_REQUEST = /^((show|list|give|get|tell)( me)? )?(what('s| is| are) )?(the |your )?(new|newest|recent|latest)( (posts?|articles?|entries|updates?))?( please)?[\s?!.]*$|\brecent posts\b/;

// Works out what the caller wants. An explicit skill in a data part wins;
// otherwise a URL or path on this site is read, a request for recent posts
// lists them, and anything else is searched.
function a2aIntent(message, origin) {
	const data = messageData(message);
	const text = messageText(message);
	const skill = data.skill;

	if (skill) {
		if (!A2A_SKILLS.includes(skill)) throw new UserError(`Unknown skill "${skill}". Use one of: ${A2A_SKILLS.join(', ')}.`);

		return { skill, query: data.query ?? text, url: data.url ?? text, limit: data.limit };
	}

	if (/^(https?:\/\/\S+|\/\S*)$/.test(text)) {
		const url = parseUrl(text, origin);

		if (url?.origin === origin) return { skill: 'read', url: url.href };
	}

	if (RECENT_REQUEST.test(oneLine(normalize(text)))) {
		return { skill: 'recent', limit: data.limit };
	}

	return { skill: 'search', query: text, limit: data.limit };
}

function resultList(results, heading) {
	if (!results.length) return `${heading}\n\nNothing found.`;

	return `${heading}\n\n` + results
		.map((r) => `- [${r.title}](${r.url})${r.date ? ` (${String(r.date).slice(0, 10)})` : ''}`)
		.join('\n');
}

async function a2aReply(intent, env, origin) {
	if (intent.skill === 'read') {
		return { text: await readPage(env, origin, intent.url), mediaType: 'text/markdown' };
	}

	if (intent.skill === 'recent') {
		const results = await recentPosts(env, origin, intent.limit);

		return { text: resultList(results, 'Recent posts:'), data: { results } };
	}

	const results = await searchSite(env, origin, intent.query, intent.limit);

	return { text: resultList(results, `Results for "${String(intent.query).trim()}":`), data: { results } };
}

function a2aMessage(version, reply, contextId) {
	const v1 = version === '1.0';
	const text = v1 ? { text: reply.text } : { kind: 'text', text: reply.text };

	if (reply.mediaType) {
		if (v1) {
			text.mediaType = reply.mediaType;
		} else {
			text.metadata = { mediaType: reply.mediaType };
		}
	}

	const parts = [text];

	if (reply.data) parts.push(v1 ? { data: reply.data, mediaType: 'application/json' } : { kind: 'data', data: reply.data });

	const message = { role: v1 ? 'ROLE_AGENT' : 'agent', parts, messageId: crypto.randomUUID() };

	if (contextId) message.contextId = contextId;

	if (!v1) message.kind = 'message';

	return message;
}

async function handleA2aMessage(rpc, version, env, origin) {
	if (!isRpc(rpc)) return rpcError(rpc?.id, -32600, 'Invalid request');

	const { id, method } = rpc;
	const params = rpc.params ?? {};

	if (id === undefined) return null;

	const methods = A2A_METHODS[version];

	if (!methods) {
		return rpcError(id, -32009, `A2A version ${version} isn't supported. Use ${A2A_PROTOCOL_VERSIONS.join(' or ')}.`);
	}

	if (method === methods.send) {
		const message = params.message;

		if (!message || !Array.isArray(message.parts) || !message.parts.length) {
			return rpcError(id, -32602, 'Invalid parameters: message.parts must contain at least one part');
		}

		if (message.taskId) {
			return rpcError(id, -32001, 'Task not found: this agent replies immediately and keeps no tasks');
		}

		let reply;

		try {
			reply = await a2aReply(a2aIntent(message, origin), env, origin);
		} catch (error) {
			if (!(error instanceof UserError)) throw error;

			reply = { text: error.message };
		}

		const result = a2aMessage(version, reply, message.contextId);

		return { jsonrpc: '2.0', id, result: version === '1.0' ? { message: result } : result };
	}

	if (method === methods.stream) {
		return rpcError(id, -32004, 'Streaming is not supported; send the message without streaming');
	}

	if (method === methods.list) {
		return { jsonrpc: '2.0', id, result: { tasks: [], nextPageToken: '', pageSize: 0, totalSize: 0 } };
	}

	if (methods.tasks.includes(method)) {
		return rpcError(id, -32001, 'Task not found: this agent replies immediately and keeps no tasks');
	}

	return rpcError(id, -32601, `Method not found: ${method}`);
}

/* ---------- Search for Agents ---------- */

function markdown(body, status = 200, headers = {}) {
	return new Response(body, {
		status,
		headers: {
			'Content-Type': 'text/markdown; charset=utf-8',
			'Accept-Query': 'text/plain',
			'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store',
			'X-Content-Type-Options': 'nosniff',
			...CORS_HEADERS,
			'Access-Control-Allow-Methods': 'GET, HEAD, QUERY, OPTIONS',
			...headers,
		},
	});
}

function oneLine(value) {
	return String(value ?? '').replace(/\s+/g, ' ').trim();
}

async function handleAgentSearch(request, env, origin, url) {
	if (request.method === 'OPTIONS') return markdown(null, 204);

	let query;

	if (request.method === 'GET' || request.method === 'HEAD') {
		query = url.searchParams.get('q');
	} else if (request.method === 'QUERY') {
		query = (await request.text()).slice(0, 500);
	} else {
		return markdown('# Method not allowed\n\nUse GET /.well-known/search?q={query}.\n', 405, { Allow: 'GET, HEAD, QUERY, OPTIONS' });
	}

	query = oneLine(query);

	if (!query) return markdown('# Missing query\n\nUse GET /.well-known/search?q={query}.\n', 400);

	let results;

	try {
		results = await searchSite(env, origin, query, url.searchParams.get('limit'));
	} catch (error) {
		if (error instanceof UserError) return markdown(`# Search unavailable\n\n${error.message}\n`, 503, { 'Retry-After': '60' });

		throw error;
	}

	const lines = [`# Search results for: ${query}`, ''];

	if (!results.length) lines.push('Nothing found.');

	for (const r of results) {
		lines.push(`## [${oneLine(r.title)}](${r.url})`, '');

		const meta = [r.date && String(r.date).slice(0, 10), r.tags.length && `Tags: ${r.tags.join(', ')}`].filter(Boolean);

		if (meta.length) lines.push(meta.join(' · '), '');

		lines.push(`Markdown: ${r.markdownUrl}`, '');

		const excerpt = oneLine(r.excerpt);

		if (excerpt) lines.push(excerpt.length > 300 ? `${excerpt.slice(0, 300).trimEnd()}…` : excerpt, '');
	}

	return markdown(request.method === 'HEAD' ? null : lines.join('\n'));
}

/* ---------- Routing ---------- */

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const path = url.pathname.replace(/\/+$/, '');
		const origin = url.origin;

		if (path === '/mcp') return handleRpc(request, (message) => handleMcpMessage(message, env, origin));

		if (path === '/mcp/server-card') return handleMcpCard(request, env, origin);

		if (path === '/.well-known/search') return handleAgentSearch(request, env, origin, url);

		if (path === '/a2a') {
			const version = a2aVersion(request);

			return handleRpc(request, (message) => handleA2aMessage(message, version, env, origin));
		}

		return env.ASSETS.fetch(request);
	},
};
