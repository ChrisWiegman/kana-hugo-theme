# Kana Theme

A warm, earthy dark Hugo theme for personal blogs. Features client-side search, a reading library, short-form notes, responsive images with AVIF and WebP conversion, and Gruvbox syntax highlighting. It's also AI ready: one setting publishes llms.txt, Markdown versions of pages, and agent discovery files, and an optional Cloudflare Worker adds MCP, A2A, and Search for Agents endpoints. All of that is off by default.

![Screenshot](https://github.com/ChrisWiegman/kana-hugo-theme/raw/main/images/screenshot.png)

**Demo**: [chriswiegman.com](https://chriswiegman.com)

**Website**: [kana.sh](https://kana.sh), which also has Kana for VS Code, Xcode, and the terminal

## Requirements

- [Hugo](https://gohugo.io) extended, v0.173.2 or later
- [Dart Sass](https://sass-lang.com/dart-sass/), on your `PATH` (the theme compiles its SCSS with it)
- [Go](https://go.dev) and Git, if you install the theme as a Hugo Module
- [Node.js](https://nodejs.org/en) + [npm](https://www.npmjs.com) and Go (for working on the theme only; see [Local Development](#local-development))

## Installation

### As a Hugo Module (recommended)

Initialize Hugo modules in your site if you haven't already:

```sh
hugo mod init github.com/your-username/your-site
```

Add the theme to your `hugo.toml`:

```toml
theme = "github.com/ChrisWiegman/kana-hugo-theme"
```

Then fetch the module:

```sh
hugo mod get github.com/ChrisWiegman/kana-hugo-theme
```

### As a Git Submodule

```sh
git submodule add https://github.com/ChrisWiegman/kana-hugo-theme themes/kana-hugo-theme
```

Then set the theme in your `hugo.toml`:

```toml
theme = "kana-hugo-theme"
```

### Manual Copy

Download `kana-hugo-theme.zip` from the [latest release](https://github.com/ChrisWiegman/kana-hugo-theme/releases/latest) and unzip it into your site's `themes` directory. Then set the theme in your `hugo.toml`:

```toml
theme = "kana-hugo-theme"
```

## Configuration

For a complete working example, see [`dev/hugo.toml`](https://github.com/ChrisWiegman/kana-hugo-theme/blob/main/dev/hugo.toml).

### Minimal Configuration

```toml
theme = "github.com/ChrisWiegman/kana-hugo-theme"

[params]
mainSections = ["posts"]
description  = "Your site description"

[outputs]
home = ["HTML", "RSS"]
```

Hugo doesn't use a theme's `[outputs]` unless you ask it to, so list each format your site wants. To take the theme's full set instead, which includes the JSON index and every AI format (they publish nothing until `agents = true`), merge it:

```toml
[outputs]
_merge = "shallow"
```

To turn on the AI features, see [AI and Agent Discovery](#ai-and-agent-discovery).

### Recommended Settings

Hugo doesn't read these from a theme, so add them to your site's `hugo.toml`. The first line goes above the first `[table]`:

```toml
enableRobotsTXT = true   # publish the theme's robots.txt, which links your sitemap

[minify]
minifyOutput = true      # same as hugo --minify: about 5 to 15% off the HTML of most pages

[markup.highlight]
noClasses = false        # use the theme's Gruvbox colors for code

[markup.goldmark.parser]
wrapStandAloneImageWithinParagraph = false   # captions for images on their own line

[markup.goldmark.renderer]
unsafe = true            # allow HTML in Markdown, which the home page intro needs
```

### Theme Parameters

| Parameter | Type | Description |
|---|---|---|
| `author` | string | Author name used as `dc:creator` in RSS feeds, the `author` meta tag, and JSON-LD (omitted when unset) |
| `authorURL` | string | Page describing the author (e.g. `"/about/"`), used as the author's URL in JSON-LD and llms.txt. Defaults to the home page |
| `identities` | string[] | Profile URLs for the author (Mastodon, GitHub, …). Emitted on the home page as `<link rel="me">` for profile verification and as `sameAs` in JSON-LD |
| `description` | string | Site description for meta tags |
| `subtitle` | string | Subtitle appended to the homepage title tag |
| `mainSections` | string[] | Content sections that hold your posts (default `["posts"]`). Every page in them, whatever its `type`, is in the homepage and blog lists, RSS feed, JSON index, and llms.txt, and gets a date, tags, and `BlogPosting` markup |
| `headerIcon` | string | Path (relative to `assets/`) to the icon shown in the site header. SVGs work too. A missing file logs a warning instead of failing the build |
| `imageSizes` | int[] | Image widths (px) to generate in srcset. Defaults to `[1700, 1420, 850, 710, 600, 300]`, which covers the 850px content column at 1x and 2x |
| `imageFormats` | string[] | Formats to encode content images in, most preferred first. The last one is the `<img>` fallback and the others become `<picture>` `<source>`s. Defaults to `["avif", "webp"]`; set `["webp"]` for plain `<img>` tags and faster builds. GIFs only use the fallback |
| `imageSizeString` | string | The HTML `sizes` attribute for responsive images: the image's displayed width as a CSS length (`px`, `vw`, or `calc()`, never `w`). Defaults to `"(max-width: 882px) calc(100vw - 2rem), 850px"`, which matches the theme's content column |
| `OpenGraph` | bool | Emit Open Graph meta tags |
| `TwitterCards` | bool | Emit Twitter Card meta tags. With `OpenGraph` also on, only the card type and `social.twitter` account are added, since X reads the rest from the Open Graph tags |
| `jsonld` | bool | Emit JSON-LD structured data (off by default). Without it, posts carry basic microdata instead |
| `jsonldBooks` | bool | Also describe every book on the library page in JSON-LD. Off by default, since it adds roughly 300 bytes per book to the page |
| `FediverseCreator` | string | Fediverse handle for `fediverse:creator` meta tag (e.g. `"@user@instance.social"`) |
| `MobileWebAppTitle` | string | `apple-mobile-web-app-title` meta value |
| `policies` | string | Path to a policies page linked in the footer, such as `"/policies/"`. On a site served from a subdirectory, this and the other paths here are relative to that subdirectory |
| `pagerSize` | int | Number of books shown per batch in the library (default `25`) |
| `agents` | bool | Turn on AI and agent features: llms.txt, Markdown page versions, discovery files, and agent endpoints. Off by default; see [AI and Agent Discovery](#ai-and-agent-discovery) |
| `llms` | object | Options for `llms.txt`; see [AI and Agent Discovery](#ai-and-agent-discovery) |
| `robots` | object | AI crawler rules for `robots.txt`; see [AI and Agent Discovery](#ai-and-agent-discovery) |
| `websubHub` | string | WebSub hub advertised in RSS feeds (default `"https://pubsubhubbub.appspot.com/"`; set to `""` to omit it) |
| `license` | object | `name`, `title`, and `link` shown in the footer (see below) |
| `social.twitter` | string | X account for the `twitter:site` meta tag, used with `TwitterCards` |
| `webmcp` | bool | Set to `false` to leave the WebMCP attributes off the search form; see [WebMCP search form](#webmcp-search-form) |
| `agentSkills`, `ard`, `mcp`, `a2a`, `agentSearch`, `poppy` | object | Options for each agent feature; see [AI and Agent Discovery](#ai-and-agent-discovery) |

### Image Quality

Hugo doesn't read `[imaging]` settings from a theme, so set them in your site's config. Hugo's defaults (quality 75, `box` resampling) visibly soften images. Recommended:

```toml
[imaging]
resampleFilter = "lanczos"

[imaging.jpeg]
quality = 85

[imaging.webp]
quality = 85
# For sites that are mostly screenshots or text, also add:
# hint = "drawing"

# AVIF's quality scale runs lower than WebP's: 60 looks the same as WebP 85
# at roughly half the size. Higher values can produce files larger than WebP.
[imaging.avif]
quality = 60
```

After changing these, delete `resources/_gen/images` so Hugo regenerates its cached images.

### License Footer

```toml
[params.license]
name  = "MIT Licensed"
title = "Short tooltip text"
link  = "https://example.com/license"
```

### Menus

The theme supports two menus: `main` (header) and `footer`.

```toml
[[menus.main]]
name    = "Blog"
pageRef = "/blog"
weight  = 10

[[menus.footer]]
name   = "RSS"
url    = "/index.xml"
weight = 10
```

### Favicon

Every page links to `/favicon.ico`, so add one to your site's `static/` folder.

### Custom Styles

Add `assets/scss/site.scss` to your site and the theme compiles it and loads it on every page, after its own stylesheets.

## Content Types

### Home Page

The home page shows the content of `content/_index.md`, then your 10 most recent posts. To get the theme's layout, with text beside an image, write the intro in HTML (this needs `unsafe = true`, from [Recommended Settings](#recommended-settings)):

```html
---
description: "Used for the home page's description in search results"
---
<div class="container">
    <div class="content">
        <div class="intro">
            <h1>Hello</h1>
            <p>A few words about you.</p>
        </div>{{< asset-image "images/me.jpg" "225" "225" "A photo of me" >}}
    </div>
</div>
```

Without a `description` there, the home page uses `params.description`.

### Posts

Standard blog posts. Recommended permalink structure:

```toml
[permalinks]
posts = "/:year/:month/:slug/"
```

Front matter:

```toml
title      = "Post title"
date       = 2025-09-15T15:47:00+00:00
draft      = false
images     = ["/images/path/to/image.jpeg"]
categories = ["Category"]
tags       = ["tag-one", "tag-two"]
```

The first entry in `images` is the featured image. It's looked up in the post's page bundle first, then in `assets/`.

### Drafts

Keep unfinished posts in an optional `content/drafts/` section. While you run `hugo server`, they're listed at the top of the home page, marked `[DRAFT]`. Posts made with `hugo new drafts/my-idea.md` start with `draft: true`, which keeps them unpublished. Leave it in until you move the file to `content/posts/`: without it, Hugo publishes the page and lists it in your sitemap.

### Blog Page

The blog page lists every post by year, with links to your categories. Add a `content/blog.md` page to activate it:

```toml
+++
title  = "Blog"
type   = "blog"
layout = "blog"
+++
```

The theme's "View All" links point to it.

### Notes

Short-form content with its own paginated archive and RSS feed at `/notes/index.xml`. Notes are grouped by year.

Notes are optional. If your site has no `content/notes/` folder, the theme leaves out everything related to notes: the feed `<link>` in the page head, the sitemap and `llms.txt` entries, and any menu entry with `pageRef = "/notes"`. The notes stylesheet loads only on the notes archive, so no other page downloads it.

Front matter:

```toml
title = "Note title"
date  = 2025-06-27T00:00:00+00:00
draft = false
```

Each note's anchor on the archive is its file name (spaces become hyphens). If two notes share a file name, the oldest keeps it and the others get their folder in front, such as `#2025-my-note`.

All notes on an archive page share one HTML page, so headings with the same text in two notes get the same `id`, and links to them reach the first. Footnotes have the same problem unless your site's config gives each page its own prefix:

```toml
[markup.goldmark.extensions.footnote]
enableAutoIDPrefix = true
```

#### Note pages

Hugo gives each note a page of its own, with a permanent URL. The archive links each note's title to its page, and so does the feed. These pages are marked `noindex, follow` and are never listed in the sitemap or the search index.

To keep notes on the archive pages only, turn their pages off in `content/notes/_index.md`. The feed then links to each note's anchor on the archive:

```yaml
---
title: "Notes"
build:
  render: always     # keep the archive itself
cascade:
  build:
    render: never    # no page for each note
    list: always
---
```

You can switch either way later: feed GUIDs don't change, so readers won't see old notes again as new items.

### Books (Library)

A reading library with interactive filtering and statistics. Books live in a headless `content/books/` section, organised by author slug.

```
content/
└── books/
    ├── index.md          # headless: true
    └── author-name/
        └── book-title.md
```

Front matter:

```toml
title    = "Book Title"
author   = "Author Name"    # or a list: ["First Author", "Second Author"]
rating   = 4                # 0 (not rated) to 5; half stars are rounded up on the page

finished = ["2024-10-23"]   # multiple dates supported for re-reads

cover    = "/images/books/book-title.jpg"   # optional

[links]
amazon      = "https://www.amazon.com/..."
openlibrary = "https://openlibrary.org/..."
goodreads   = "https://www.goodreads.com/..."

[reference]
isbn = "9780000000000"
asin = "B000000000"
```

Write dates as `YYYY-MM-DD`. A date or rating that Hugo can't read is skipped with a warning in the build log.

`cover` and `reference.asin` are stored for use by your own templates; the theme doesn't use them. `reference.isbn` is included in the library's Markdown output and, with `jsonldBooks`, its JSON-LD. New books can be scaffolded with `hugo new books/author-name/book-title.md`, which uses the `books` archetype.

The library page supports filtering by year finished, author, and star rating, plus sorting by title, author, rating, or date. A statistics panel counts the books read each year, by each of the top authors, and with each rating. A book read twice in a year counts once.

Books load progressively. The page's HTML includes only the first batch of books, most recently finished first (controlled by `params.pagerSize`, default 25; this is separate from Hugo's `pagination.pagerSize`, which controls the notes archive). The full list is published as a fingerprinted JSON file next to the page (`library/books.<hash>.json`, created automatically) and fetched in the background, and further batches append to the bottom of the list as you scroll, with a "Load More Books" link as a fallback trigger. Only the books on screen are in the DOM. Sorting and filtering cover the whole library and start back at the first batch. Without JavaScript, the page shows the first batch and, when the `markdown` output is enabled, links to the Markdown version for the full list.

Add a `content/library.md` page with `type: library` and `layout: library` to activate it. The page title is used as the library heading.

### Search

Add a `content/search.md` page:

```toml
+++
title = "Search"
layout = "search"
+++
```

Search uses [Hugo's built-in search](https://gohugo.io/configuration/search/) and runs entirely client-side, with no server required. It covers the full text of every page plus titles, descriptions, tags, and categories, matches word variations, and finds exact phrases in quotes. The theme turns it on for you, and no `[outputs]` entry is needed.

The search page itself is marked `noindex` and left out of the sitemap, and the theme's search forms only appear when it exists.

Pages in the `books`, `notes`, and `drafts` sections and the search page are left out of the results. To change that, or how fields are weighted, set the matching key under `[search]` in your site's config. Your value replaces the theme's:

```toml
[[search.excludes]]
path = "{/books/**,/notes/**,/drafts/**,/search,/private/**}"
```

The search page loads a module script and fetches its index from `/_search/`, so a Content Security Policy needs `script-src 'self'` and `connect-src 'self'`. Every file there except `meta.json` has a hash in its name, so you can cache the rest for a long time. For Cloudflare, add to `static/_headers`:

```
/_search/client.*
  Cache-Control: public, max-age=31536000, immutable

/_search/c_*
  Cache-Control: public, max-age=31536000, immutable

/_search/m_*
  Cache-Control: public, max-age=31536000, immutable

/_search/r_*
  Cache-Control: public, max-age=31536000, immutable
```

## AI and Agent Discovery

Everything in this section is off unless you turn it on with one switch:

```toml
[params]
agents = true
```

With `agents` unset or `false`, the theme publishes none of these files, even if your `[outputs]` lists their formats. That covers llms.txt, llms-full.txt, the Markdown versions of pages, the agent skill, the ARD manifest, the API catalog and OpenAPI description, `poppy.json`, and the MCP and A2A cards. Pages also leave out everything that points to them: the Markdown `<link rel="alternate">`, the JSON-LD Markdown encoding, the discovery `<link>`s, the `Agentmap:` line in robots.txt, the Search for Agents `<meta>` tags, and the WebMCP form attributes.

Some things work either way:
- The `robots.txt` AI rules (`blockAgents` and content signals), because they limit what AI crawlers do.
- The library's Markdown list, which is the no-JavaScript fallback for the library page.
- The JSON index (`index.json`), if `"json"` is in `outputs.home`. The site's own search doesn't use it, but the agents Worker does.

With `agents = true`, each feature below also needs its own output format or setting. List the formats you want:

```toml
[params]
agents = true

[outputs]
home = ["HTML", "RSS", "JSON", "markdown", "llms", "llmsfull", "agentskills", "ard", "apicatalog", "poppy"]
page = ["HTML", "markdown"]
# With workers/agents.mjs deployed, also add "mcpcard" and "agentcard" to home.
```

Merging the theme's `[outputs]` instead (see [Minimal Configuration](#minimal-configuration)) turns on the MCP and A2A cards too, so only do that with the Worker deployed.

`workers/agents.mjs` doesn't read the switch. If you turn `agents` off, also remove the Worker, or its routes, from your Wrangler config.

### llms.txt and llms-full.txt

Add `"llms"` and `"llmsfull"` to `outputs.home` to publish:

- **`/llms.txt`**: a Markdown index of the site following the [llms.txt proposal](https://llmstxt.org): the site description, top-level pages, recent posts, and links to the archive, notes, feeds, and sitemap.
- **`/llms-full.txt`**: the full Markdown of every post in `mainSections`, newest first, each with a small front matter block (title, URL, dates, tags).

```toml
[params.llms]
summary   = "A paragraph of extra context shown under the description."
limit     = 50   # recent posts listed in llms.txt (default 50)
fullLimit = 0    # posts included in llms-full.txt (default 0 = all)
```

### Markdown versions of pages

Add `"markdown"` to `outputs.page` to publish an `index.md` next to each page's `index.html`, and to `outputs.home` to publish `/index.md` for the homepage (its intro and the 10 most recent posts). Each page links to it with `<link rel="alternate" type="text/markdown">`, and llms.txt and JSON-LD point to it, so agents can read clean text instead of parsing HTML. Shortcodes are rendered and root-relative links are made absolute. The blog archive lists every post, and the library lists every book with its author, rating, finish dates, and ISBN.

### Agent Skills index

Add `"agentskills"` to `outputs.home` to publish an [Agent Skills discovery index](https://github.com/cloudflare/agent-skills-discovery-rfc) at `/.well-known/agent-skills/index.json`. It lists one skill, `/.well-known/agent-skills/<name>/SKILL.md`, that tells agents how to read the site: fetching pages as Markdown, starting from llms.txt, searching the JSON index, the RSS feed and sitemap, and the content signals and license that apply. Each section only appears when the matching output or parameter is enabled. The index's SHA-256 digest is computed from the published file at build time, so it always matches.

```toml
[params.agentSkills]
name                = "my-site"   # skill name (default: the site title, lowercased with hyphens; "site-<language>" if it has no Latin letters or digits)
description         = "..."       # one-line skill description (default: generated from the site title and URL)
markdownNegotiation = true        # tell agents they can request Markdown with Accept: text/markdown (default false)
```

Only set `markdownNegotiation` if your host actually serves `index.md` for `Accept: text/markdown` requests (for example with a Cloudflare URL rewrite rule); the theme can't do that from static files alone.

### Agentic Resource Discovery manifest

Add `"ard"` to `outputs.home` to publish an [ARD](https://agenticresourcediscovery.org) manifest at `/.well-known/ard.json`, plus an identical copy at the predecessor path `/.well-known/ai-catalog.json` that older consumers and scanners look for. It lists the machine-readable resources the site publishes: the agent skill, llms.txt, the JSON search index, the RSS feed, the OpenAPI description, the MCP server, and the A2A agent, each only when its output is enabled. Each entry gets a `urn:air:<domain>:<namespace>:<name>` identifier and a few sample queries. `robots.txt` gets an `Agentmap:` line, and the home page gets `<link rel="ard">` and `<link rel="ai-catalog">`.

List any other resources (an MCP server card, say) in `params.ard.entries`; each is added to the manifest as written:

```toml
[[params.ard.entries]]
identifier            = "urn:air:example.com:mcp:site"
displayName           = "Example MCP server"
type                  = "application/mcp-server-card+json"
url                   = "https://example.com/.well-known/mcp/server-card.json"
representativeQueries = ["search example.com", "read a post from example.com"]
```

Serve both files with `Access-Control-Allow-Origin: *` (see [Headers for discovery files](#headers-for-discovery-files)).

### API catalog and OpenAPI description

Add `"apicatalog"` to `outputs.home` to publish an [RFC 9727](https://www.rfc-editor.org/rfc/rfc9727) API catalog at `/.well-known/api-catalog` and the OpenAPI 3.1 description it links to at `/openapi.json`. The "API" is the site's static files: the search index, Markdown pages, llms.txt, the feeds, and the sitemap, all read-only with no authentication. The catalog's `service-doc` link points to the agent skill, or to llms.txt if the skill is off. The home page gets `<link rel="api-catalog">`.

On a multilingual site, each language's catalog, `openapi.json`, and `ai-catalog.json` are published under that language's path, next to its other files.

The catalog file has no extension, so your host must serve it as `application/linkset+json`.

### MCP server and A2A agent (Cloudflare Workers)

`workers/agents.mjs` gives sites hosted on Cloudflare Workers two small, read-only agent endpoints, both answered from files Hugo already publishes and both without sign-in:

- An [MCP](https://modelcontextprotocol.io) server at `/mcp` (Streamable HTTP, stateless, JSON responses).
- An [A2A](https://a2a-protocol.org) agent at `/a2a` (JSON-RPC binding, protocol 1.0 and 0.3). It replies to each message at once and keeps no tasks: send words to search for, "recent posts", or a page URL, or a data part such as `{"skill": "search", "query": "hugo", "limit": 5}`. It's keyword matching, not a conversational agent, and its card says so.

The MCP tools:

- **`search_site`**: searches the JSON search index for the words in the query, with pages that contain the whole phrase first.
- **`list_recent_posts`**: the newest posts from the search index.
- **`get_page`**: any page on the site as Markdown (needs the `markdown` page output).

If you installed the theme as a Hugo Module, there's no `themes/` folder, so copy `workers/agents.mjs` into your site and use that path for `main`.

Point your Worker at it and send only those paths to it, so every other request is still served as a static file without running the Worker:

```jsonc
// wrangler.jsonc
{
  "main": "themes/kana-hugo-theme/workers/agents.mjs",
  "assets": {
    "directory": "./public",
    "binding": "ASSETS",
    "run_worker_first": ["/mcp", "/mcp/*", "/a2a"]
  }
}
```

Then add `"mcpcard"` to `outputs.home` to publish its [MCP Server Card](https://github.com/modelcontextprotocol/experimental-ext-server-card) at `/.well-known/mcp/server-card.json`. The Worker also serves the card at `/mcp/server-card` and takes its name, title, and version from it. Add `"agentcard"` to publish the A2A Agent Card at `/.well-known/agent-card.json`. The ARD manifest and the agent skill list each endpoint once its card is enabled. Only enable the cards with the Worker deployed.

```toml
[params.mcp]
name        = "com.example/site"   # reverse-DNS server name (default: from the site's domain)
version     = "1.0.0"              # default 1.0.0
description = "..."                # default: generated from the site title

[params.a2a]
version     = "1.0.0"              # agent version (default 1.0.0)
description = "..."                # default: generated from the site title
```

### Search for Agents (Cloudflare Workers)

The same Worker answers [Search for Agents](https://developers.cloudflare.com/ai-search/how-to/search-for-agents/) at `/.well-known/search?q={query}`, so agents can search the whole site instead of crawling it. It returns Markdown beginning with `# Search results for: {query}`, with each result's title, date, tags, Markdown URL, and an excerpt. Add `limit` to change the number of results (default 10, max 50). It also takes a `QUERY` request with the query as a `text/plain` body, which its `Accept-Query` header advertises. A missing query gets a 400 and a missing search index a 503 with `Retry-After`.

Add the path to `run_worker_first`, then turn on the advertisements:

```jsonc
"run_worker_first": ["/mcp", "/mcp/*", "/a2a", "/.well-known/search"]
```

```toml
[params.agentSearch]
enabled       = true
instructions  = "..."   # optional; the default explains how to call the endpoint
documentation = "..."   # optional; defaults to Cloudflare's Search for Agents docs
```

With `agents = true` as well, that adds `agent:endpoint`, `agent:method`, `agent:instructions`, and `agent:documentation` `<meta>` tags to every page's `<head>`, plus a matching `agent:` block to the front matter of every Markdown output. Leave it off unless the Worker is deployed with the route.

### Personal Agent Protocol

Add `"poppy"` to `outputs.home` to publish a [Personal Agent Protocol](https://personalagentprotocol.org) declaration at `/.well-known/poppy.json`. It's website-only (`"web": {}`): it names the site and its domain and declares no agent, API sessions, or sign-in.

```toml
[params.poppy]
organization = "Example Co"   # default: the site title
```

### WebMCP search form

The search form carries the declarative [WebMCP](https://github.com/webmachinelearning/webmcp/blob/main/declarative-api-explainer.md) attributes (`toolname`, `tooldescription`, `toolparamdescription`), so an agent in a WebMCP-capable browser can use it as an `open_search_results` tool. They're plain HTML: no JavaScript is loaded for them. They're added when `agents = true`; set `params.webmcp = false` to leave them out even then.

### Headers for discovery files

Static hosts serve files by extension, so set these headers yourself. For Cloudflare Workers or Pages, add to `static/_headers`:

```
/.well-known/api-catalog
  Content-Type: application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"
  Access-Control-Allow-Origin: *

/.well-known/ard.json
  Access-Control-Allow-Origin: *

/.well-known/ai-catalog.json
  Access-Control-Allow-Origin: *

/.well-known/poppy.json
  Access-Control-Allow-Origin: *

/openapi.json
  Content-Type: application/vnd.oai.openapi+json
  Access-Control-Allow-Origin: *

/.well-known/mcp/server-card.json
  Content-Type: application/mcp-server-card+json
  Access-Control-Allow-Origin: *

/.well-known/agent-card.json
  Access-Control-Allow-Origin: *
  Cache-Control: public, max-age=3600
```

### robots.txt AI rules

`robots.txt` allows all crawlers by default. Optionally publish [content signals](https://contentsignals.org), which say how content may be used once it's accessed, and block specific crawlers entirely:

```toml
[params.robots]
blockAgents = ["CCBot"]   # each gets "Disallow: /"

[params.robots.contentSignals]
search   = true    # search indexes, links, and excerpts
ai-input = true    # grounding and retrieval for AI answers
ai-train = false   # training or fine-tuning models
```

### Structured data

With `jsonld = true`, every page except the 404 gets one schema.org `@graph` linking:

- a `Person` for `author` (with `authorURL` and, on the home page, `identities` as `sameAs`)
- the `WebSite`, with a `SearchAction` when a search page exists
- the current page as a `BlogPosting`, `CollectionPage`, `SearchResultsPage`, or `WebPage`, with publish and modified dates, author, image, keywords, and its Markdown version (with `agents = true`)
- a `BreadcrumbList`
- optionally, each book in the library as a `Book` with your rating as a `Review` (`jsonldBooks = true`)

Modified dates in JSON-LD and the sitemap come from `.Lastmod`, which uses each file's last git commit when `enableGitInfo = true`.

## Shortcodes

### asset-image

Inserts an image from `assets/`, converted to the formats in `params.imageFormats` (AVIF and WebP by default). SVGs, remote URLs, and files in `static/` are used as they are.

```
{{< asset-image "images/photo.jpg" "800" "600" "Alt text" >}}
{{< asset-image path="images/photo.jpg" width="800" alt="Alt text" >}}
```

Leave out the height, or with named parameters the width, to keep the image's shape. With neither, the image is cropped to 225×225.

| Position | Parameter | Default | Description |
|---|---|---|---|
| 1 | `path` | — | Path relative to `assets/`, or a URL |
| 2 | `width` | from `height`, or `"225"` | Displayed width in pixels (the image is generated at up to 2x for high-density screens) |
| 3 | `height` | from `width`, or `"225"` | Displayed height in pixels |
| 4 | `alt` | `""` | Alt text |

## Markdown Render Hooks

### Images

Markdown images are resolved from the page bundle first, then from `assets/`, and automatically rendered with:

- Responsive AVIF and WebP `srcset`s (in a `<picture>`) based on `params.imageSizes` and `params.imageFormats` (sizes wider than the original image are skipped, so images are never upscaled)
- Lazy loading (`loading="lazy"`)
- `<figure>`/`<figcaption>` for images on their own line with a title, such as `![Alt text](photo.jpg "Caption")`. This needs `wrapStandAloneImageWithinParagraph = false` (see [Recommended Settings](#recommended-settings))

Images the theme cannot process (remote URLs, `data:` images, files in `static/`, SVGs) are rendered as a plain `<img>` instead of failing the build. An SVG also works as a post's featured image.

### Tables

Tables wider than the page scroll sideways inside a `<div class="table">`, and remain ordinary tables for screen readers.

### Code Blocks

Code blocks support extra attributes:

````markdown
```go {file="main.go"}
package main
```
````

| Attribute | Default | Description |
|---|---|---|
| `file` | | Filename shown above the block. Its extension sets the language when the fence has none |
| `details` | `false` | Make the block collapsible |
| `summary` | `"Details"` | Label for a collapsible block |
| `open` | `false` | Start a collapsible block expanded |
| `trim` | `true` | Remove blank lines from the start and end of the code. The first line keeps its indentation |

The Gruvbox colors are CSS classes, and Hugo uses inline styles by default. Turn on classes in your site's config, since Hugo doesn't read `[markup]` settings from a theme:

```toml
[markup.highlight]
noClasses = false
```

## Features

- **Dark theme** — warm Gruvbox-inspired palette
- **Client-side search** — no server needed; Hugo's built-in search over titles, tags, categories, and full text
- **Blog archive** — every post by year, with links to your categories
- **Reading library** — filterable, sortable book list with statistics
- **Notes** — short-form content with its own RSS feed
- **Responsive images** — automatic AVIF and WebP conversion, srcset generation, lazy loading
- **Syntax highlighting** — Gruvbox theme, collapsible blocks, filename labels
- **SEO** — Open Graph, Twitter Cards, Schema.org, Fediverse creator meta tag, canonical URLs, JSON-LD
- **AI ready (opt-in)** — with `agents = true`: llms.txt, llms-full.txt, Markdown versions of pages, an Agent Skills index, ARD and API catalog manifests, WebMCP form markup, and an optional Cloudflare Worker with MCP, A2A, and Search for Agents endpoints
- **AI controls** — robots.txt content signals and per-crawler blocking, whether or not the AI features are on
- **IndieWeb identity** — `rel="me"` links for profile verification
- **RSS** — full-text feeds for the site, notes, and each section, category, and tag
- **Sitemap** included, and **robots.txt** with `enableRobotsTXT = true`

## Local Development

`make install` installs the npm packages, including Dart Sass, and the template formatter. It needs Node.js, npm, and Go. `make dev` uses the Dart Sass it installs, so run it once first; the other targets run it for you.

### Running the Development Site

```sh
make dev
```

The site will be available at `http://localhost:1313`.

### End-to-End Testing

```sh
make test
```

Runs Playwright browser tests (Chromium) against the dev site, and builds the small site in `e2e/fixture` to check cases the dev site doesn't cover. Requires `hugo` on your `PATH`.

`npm run e2e:minify` runs the same tests with the dev site minified, as `hugo --minify` publishes it. CI runs both.

### Linting

```sh
make lint
```

Runs ESLint over the theme scripts, Playwright tests, and tooling scripts.

### Changelog

```sh
make change
```

Adds a changelog entry for your change to `.changes/unreleased/` with [Changie](https://changie.dev). `make changelog 1.2.3` gathers the entries into a new version, and `make release 1.2.3` builds the theme zip. `make release` runs `make clean` first, which deletes `node_modules`, `bin`, and `.claude`.

### Updating Screenshots

```sh
make screenshots
```

Regenerates `images/screenshot.png` (1500×1000) and `images/tn.png` (900×600) from the dev site.

## Project Structure

```
├── .changes/               # changelog entries (Changie)
├── archetypes/             # templates for hugo new
├── assets/
│   ├── agent-skills/
│   │   └── SKILL.md        # agent skill template for the Agent Skills index
│   ├── scripts/
│   │   ├── library.js      # book list loading, filtering, and sorting
│   │   └── search.js       # search results page
│   └── scss/               # component-based stylesheets
├── dev/                    # local development site
│   ├── content/
│   └── hugo.toml
├── e2e/                    # Playwright tests
│   └── fixture/            # small site for edge cases, built by fixture.spec.js
├── images/                 # theme screenshots
├── layouts/
│   ├── _build/             # adds dates to Hugo's search index
│   ├── _default/           # generic list and JSON templates
│   ├── _markup/            # image, table, and code block render hooks
│   ├── blog/               # blog archive template
│   ├── library/            # reading library template
│   ├── notes/              # notes archive and RSS feed
│   ├── _partials/          # shared template fragments (agents/enabled.html is the AI switch)
│   ├── shortcodes/         # asset-image shortcode
│   ├── baseof.html
│   ├── home.html
│   ├── home.agentskills.json # Agent Skills discovery index
│   ├── home.apicatalog     # RFC 9727 API catalog (and /openapi.json)
│   ├── home.ard.json       # ARD manifest (and ai-catalog.json)
│   ├── home.agentcard.json # A2A Agent Card
│   ├── home.mcpcard.json   # MCP Server Card
│   ├── home.poppy.json     # Personal Agent Protocol declaration
│   ├── home.llms.txt       # llms.txt
│   ├── home.markdown.md    # Markdown version of the homepage
│   ├── home.llmsfull.txt   # llms-full.txt
│   ├── index.json          # JSON index of posts and pages, for agents
│   ├── robots.txt
│   ├── rss.xml
│   ├── search.html
│   ├── search.markdown.md
│   ├── single.html
│   ├── single.markdown.md  # Markdown version of each page
│   ├── sitemap.xml
│   ├── term.html
│   └── 404.html
├── scripts/
│   └── screenshots.mjs     # screenshot generation script
└── workers/
    └── agents.mjs          # read-only MCP server, A2A agent, and Search for Agents for Cloudflare Workers
```

## Formatting

Templates in `layouts/` are formatted with [gotmplfmt](https://github.com/gohugoio/gotmplfmt). `make install` installs a pinned version into `./bin`, which is where the gotmplfmt VS Code extension (configured in `.vscode/settings.json`) looks for it.

## License

[MIT](https://github.com/ChrisWiegman/kana-hugo-theme/blob/main/LICENSE.txt)
