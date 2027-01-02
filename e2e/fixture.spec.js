const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

/* global document, DOMParser -- used inside functions that run in the browser */

// Builds e2e/fixture once and checks the files it publishes.
let output;

const read = (file) => fs.readFileSync(path.join(output, 'public', file), 'utf8');

test.beforeAll(() => {
	output = fs.mkdtempSync(path.join(os.tmpdir(), 'kana-fixture-'));

	execFileSync('hugo', [
		'--source',
		path.join(__dirname, 'fixture'),
		'--destination',
		path.join(output, 'public'),
		'--noBuildLock',
	], { env: { ...process.env, HUGO_RESOURCEDIR: path.join(output, 'resources') }, stdio: 'pipe' });
});

test.afterAll(() => {
	fs.rmSync(output, { recursive: true, force: true });
});

test('category filter links point to pages that exist', () => {
	const html = read('categories/other/index.html');
	const links = [...html.matchAll(/href="\/sub\/(categories\/[^"]+)" class="category">([^<]+)</g)];

	expect(links.map((link) => link[2])).toEqual(['Other', 'R&amp;D', 'Web Development']);

	for (const [, href] of links) {
		expect(fs.existsSync(path.join(output, 'public', decodeURI(href), 'index.html'))).toBe(true);
	}
});

test('taxonomy and section feeds list only their own posts', () => {
	const titles = (file) => [...read(file).matchAll(/<item>\s*<title>([^<]*)</g)].map((match) => match[1]);
	const channel = (file) => read(file).split('<item>')[0];

	const posts = ['Two', 'One', 'Images', 'Code', 'Quotes', 'Shapes', 'Bundle', 'Undated and Pneumonoultramicroscopicsilicovolcanoconiosis'];

	expect(titles('index.xml')).toEqual(posts);
	expect(titles('posts/index.xml')).toEqual(posts);
	expect(titles('categories/other/index.xml')).toEqual(['Two']);
	expect(channel('categories/other/index.xml')).toContain('<link>https://example.com/sub/categories/other/</link>');
	expect(channel('index.xml')).toContain('<link>https://example.com/sub/</link>');
	expect(channel('index.xml')).toContain('<title>Tom &amp; &#34;Jo&#34; Blog</title>');
});

test('names with special characters are escaped once', () => {
	const feed = read('index.xml');
	const notes = read('notes/index.xml');

	expect(feed).toContain('<dc:creator>Pat &amp; Co</dc:creator>');
	expect(feed).toContain('<category>R&amp;D</category>');
	expect(notes).toContain('<dc:creator>Pat &amp; Co</dc:creator>');
	// Descriptions hold HTML, so they're escaped as HTML and then as XML.
	expect(notes).toContain('<description>It’s a note about “R&amp;amp;D”.</description>');

	expect(read('index.html')).toContain('title="Tom &amp; &#34;Jo&#34; Blog" />');
	expect(read('index.html')).toContain('title="Tom &amp; &#34;Jo&#34; Blog - Personal Notes" />');
});

test('feeds and Markdown pages make root-relative links absolute', () => {
	const item = read('index.xml').split('<title>One</title>')[1];
	const markdown = read('posts/one/index.md');

	expect(item).toContain('<a href="https://example.com/sub/posts/two/">Second post</a>');
	expect(item).toContain('<a href="//cdn.example.net/x">another site</a>');
	expect(item).toMatch(/<source type="image\/avif" srcset="https:\/\/example\.com\/sub\/pixel_[^"]+\.avif"/);
	expect(item).toMatch(/<img src="https:\/\/example\.com\/sub\/pixel_[^"]+\.webp"/);

	expect(markdown).toContain('[Second post](https://example.com/sub/posts/two/)');
	expect(markdown).toContain('[another site](//cdn.example.net/x)');
	expect(markdown).toMatch(/<img src="https:\/\/example\.com\/sub\/pixel_[^"]+\.webp"/);
});

test('images that cannot be resized are used as they are', () => {
	const html = read('posts/images/index.html');

	expect(html).toMatch(/<header>[\s\S]*<img\s+src="https:\/\/example\.com\/sub\/icon\.svg" height="20" alt="" \/>[\s\S]*<\/header>/);
	expect(html).toMatch(/<figure>\s*<img src="\/sub\/icon\.svg" alt="Images" decoding="async" fetchpriority="high" \/>/);
	expect(html).toContain('<img src="/sub/icon.svg" width="20" height="20" alt="An SVG" />');
	expect(html).toContain('<img src="/sub/missing.png" width="20" height="20" alt="A missing file" />');
	expect(read('index.xml')).not.toContain('<enclosure');
});

test('code blocks inside lists load the highlight styles and honor trim=false', () => {
	const html = read('posts/code/index.html');

	expect(html).toMatch(/css\/gruvbox\.[^"]+\.css/);
	expect(html).toMatch(/<code class="language-bash" data-lang="bash"><span class="line"><span class="cl">\n/);
	expect(read('posts/two/index.html')).not.toContain('css/gruvbox');
});

test('the search index holds plain text', () => {
	const index = JSON.parse(read('index.json'));

	expect(index.find((page) => page.title === 'Quotes').contents).toBe('It’s “quoted” & <plain>.\n');
});

test('Hugo\'s search index covers posts but not notes or the search page', () => {
	const html = read('search/index.html');
	const client = html.match(/data-client="?\/sub\/(_search\/client[^" >]+)/);
	const index = JSON.parse(read('_search/meta.json'));
	const urls = index.pages.map(([url]) => url);

	expect(client).not.toBeNull();
	expect(fs.existsSync(path.join(output, 'public', client[1]))).toBe(true);
	expect(urls.some((url) => url.endsWith('/posts/quotes/'))).toBe(true);
	expect(urls.filter((url) => /\/(notes|search)\//.test(url))).toEqual([]);
	expect(JSON.stringify(index)).toContain('"2026"');
});

const meta = (file, name) => (read(file).match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`)) || [])[1];
const canonical = (file) => (read(file).match(/<link rel="canonical" href="([^"]*)"/) || [])[1];

test('every page links the main feed, the notes feed, and then its own, each once', () => {
	const feeds = (file) => [...read(file).matchAll(/type="application\/rss\+xml" href="https:\/\/example\.com\/sub\/([^"]*)" title="([^"]*)"/g)].map((match) => [match[1], match[2]]);
	const site = 'Tom &amp; &#34;Jo&#34; Blog';
	const shared = [['index.xml', site], ['notes/index.xml', `${site} - Personal Notes`]];

	expect(feeds('index.html')).toEqual(shared);
	expect(feeds('posts/one/index.html')).toEqual(shared);
	expect(feeds('notes/index.html')).toEqual(shared);
	expect(feeds('categories/other/index.html')).toEqual([...shared, ['categories/other/index.xml', `${site} - Other`]]);
});

test('each page of the notes archive has its own URL and title', () => {
	expect(canonical('notes/index.html')).toBe('https://example.com/sub/notes/');
	expect(read('notes/index.html')).toContain('<title>Notes - Tom');

	expect(canonical('notes/page/2/index.html')).toBe('https://example.com/sub/notes/page/2/');
	expect(meta('notes/page/2/index.html', 'og:url')).toBe('https://example.com/sub/notes/page/2/');
	expect(read('notes/page/2/index.html')).toContain('<title>Notes - Page 2 - Tom');
});

test('the search and 404 pages stay out of search engines', () => {
	expect(meta('search/index.html', 'robots')).toBe('noindex, follow');
	expect(read('sitemap.xml')).not.toContain('/search/');

	expect(meta('404.html', 'robots')).toBe('noindex, follow');
	expect(read('404.html')).not.toMatch(/rel="canonical"|og:|twitter:|name="description"/);
});

test('descriptions are never empty and agree with Open Graph', () => {
	expect(meta('index.html', 'description')).toBe('A fixture site.');
	expect(meta('categories/other/index.html', 'description')).toBe('Posts about Other on Tom &amp; &#34;Jo&#34; Blog.');
	expect(meta('categories/other/index.html', 'og:description')).toBe(meta('categories/other/index.html', 'description'));
	expect(meta('posts/one/index.html', 'og:description')).toBe(meta('posts/one/index.html', 'description'));
	expect(read('search/index.html')).not.toMatch(/name="description"|og:description/);
});

test('sites can still call partials by their old names', () => {
	const [, text] = read('old-partials/index.html').match(/<p id="llms-description">([^<]*)</);

	expect(text).toMatch(/^The first post\./);
	expect(text).toBe(meta('posts/one/index.html', 'description'));
});

test('posts with an image allow large previews, and X tags do not repeat Open Graph', () => {
	expect(meta('posts/images/index.html', 'robots')).toBe('max-image-preview:large');
	expect(meta('posts/two/index.html', 'robots')).toBeUndefined();

	expect(meta('posts/images/index.html', 'twitter:card')).toBe('summary_large_image');
	expect(meta('posts/two/index.html', 'twitter:card')).toBe('summary');
	expect(meta('posts/two/index.html', 'twitter:site')).toBe('@pat');
	expect(read('posts/images/index.html')).not.toMatch(/twitter:(title|description|image)/);
});

test('posts carry microdata when JSON-LD is off, and other pages carry none', () => {
	const post = read('posts/one/index.html');

	expect(post).toContain('itemscope itemtype="https://schema.org/BlogPosting"');
	expect(post).toMatch(/<time class="dt-published" itemprop="datePublished"/);

	for (const file of ['search/index.html', 'library/index.html', 'blog/index.html']) {
		expect(read(file)).not.toContain('itemprop');
	}
});

test('the blog page links to the categories', () => {
	const html = read('blog/index.html');

	expect(html).toContain('<a aria-current="page" href="/sub/blog/" class="category">All Posts</a>');
	expect(html).toContain('<a href="/sub/categories/other/" class="category">Other</a>');
});

test('front matter in unusual shapes neither breaks the build nor gets lost', () => {
	const post = read('posts/shapes/index.html');
	const books = JSON.parse(read(read('library/index.html').match(/data-books-url="\/sub\/([^"]+)"/)[1]));
	const book = (title) => books.find((item) => item.title === title);

	// The post has a type of its own, but it is in mainSections, so it's listed everywhere.
	expect(post).toContain('<a href="/sub/tags/solo/">solo</a>');
	expect(post).toContain('<time ');
	expect(read('index.html')).toContain('href="/sub/posts/shapes/"');
	expect(JSON.parse(read('index.json')).find((page) => page.title === 'Shapes')).toMatchObject({ kind: 'post', tags: ['solo'], categories: [] });

	expect(book('Twice')).toMatchObject({ author: 'Ann, Bob', rating: 5, dates: ['01 Jun, 2024', '01 Jan, 2024'] });
	expect(book('Over')).toMatchObject({ rating: 5, dates: ['05 May, 2023'] });
	expect(book('Greek').dates).toEqual([]);
	expect(book('Bad date')).toMatchObject({ rating: 4, dates: [] });
	expect(read('library/index.md')).toContain('- Twice by Ann, Bob — 4.5/5 — finished 2024-01-01, 2024-06-01\n');
	expect(read('library/index.md')).toContain('- Over by Cat — 5/5 — finished 2023-05-05\n');
});

test('summary cards count books, not times read', () => {
	const cards = [...read('library/index.html').matchAll(/data-filter-(?:year|rating)="(\d+)" aria-pressed="false">[\s\S]*?<span class="summary-count">(\d+)<\/span>\s*<span class="summary-label">(\w+)/g)].map((match) => match.slice(1));

	expect(cards).toEqual([['2025', '2', 'books'], ['2024', '1', 'book'], ['2023', '1', 'book'], ['5', '3', 'books'], ['4', '1', 'book'], ['3', '1', 'book'], ['2', '1', 'book']]);
});

test('undated posts and notes are labelled, not dated to year 1', () => {
	expect(read('blog/index.html')).toContain('<h2 class="main-header">Undated</h2>');
	expect(read('blog/index.html')).toMatch(/Undated and [^<]*<\/h3> <span class="post-day">—</);
	expect(read('notes/page/2/index.html')).toContain('<h2 class="main-header">Undated</h2>');
	expect(read('index.xml').split('<title>Undated')[1]).not.toContain('<pubDate>');

	for (const file of ['blog/index.html', 'blog/index.md', 'notes/page/2/index.html', 'index.xml', 'notes/index.xml', 'llms.txt', 'index.json']) {
		expect(read(file), file).not.toMatch(/0001/);
	}
});

test('pages that are never rendered are not linked to', () => {
	for (const file of ['index.html', 'blog/index.html', 'tags/solo/index.html', 'index.json', 'index.xml', 'llms.txt']) {
		expect(read(file), file).not.toContain('Hidden');
	}

	expect(read('sitemap.xml')).not.toContain('<loc></loc>');
});

test('notes have unique anchors that the feed links to', () => {
	const ids = ['notes/index.html', 'notes/page/2/index.html'].map((file) => [...read(file).matchAll(/<article class="note" id="([^"]*)"/g)].map((match) => match[1]));
	const feed = read('notes/index.xml');

	expect(ids).toEqual([['it-works', '2025-same'], ['same', 'a-spaced-name']]);
	expect([...feed.matchAll(/<title>[^<]*<\/title><link>([^<]*)</g)].map((match) => match[1])).toEqual([
		'https://example.com/sub/notes/#it-works',
		'https://example.com/sub/notes/#2025-same',
		'https://example.com/sub/notes/page/2/#same',
		'https://example.com/sub/notes/page/2/#a-spaced-name',
	]);
	// GUIDs stay as they were, so feed readers don't see old notes as new.
	expect(feed).toContain('<guid isPermaLink="false">notes/2025/same.md</guid>');
});

test('configured paths keep the subdirectory, and languages use hyphens', () => {
	const html = read('posts/bundle/index.html');

	expect(html).toContain('href="https://example.com/sub/policies"');
	expect(html).toContain('href="https://example.com/sub/license/"');
	expect(html).toContain('href="https://example.com/sub/favicon.ico"');
	expect(html).toContain('<html lang="en-US"');
	expect(read('index.xml')).toContain('<language>en-US</language>');
});

test('images load from the page bundle, and odd destinations do not break the build', () => {
	const html = read('posts/bundle/index.html');

	expect(html).toContain('<img src="/sub/posts/bundle/cover.svg" alt="Bundle"');
	expect(html).toContain('<img src="./50%25%20off.svg" alt="Odd name"');
	expect(html).toContain('<img src="./1:2.jpg" alt="Colon"');
	expect(html).toContain('<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="Inline"');
	expect(html).toContain('<img src="/sub/static.png" alt="Static"');
});

test('asset-image works out a missing height and takes named parameters', () => {
	const html = read('posts/images/index.html');

	expect(html).toMatch(/<img src="[^"]+\.webp" width="40" height="40" alt="" \/>/);
	expect(html).toMatch(/<img src="[^"]+\.webp" width="30" height="30" alt="Named" \/>/);
});

test('feeds survive "]]>" in a post or note, and code keeps its first line\'s indent', async ({ page }) => {
	for (const file of ['index.xml', 'notes/index.xml']) {
		const error = await page.evaluate((xml) => new DOMParser().parseFromString(xml, 'text/xml').querySelector('parsererror')?.textContent, read(file));

		expect(error, file).toBeUndefined();
	}

	expect(read('posts/shapes/index.html')).toMatch(/<span class="cl"><span class="w"> {4}<\/span><span class="nt">indented/);
	expect(read('posts/shapes/index.md')).toContain('[ref]: https://example.com/sub/file.txt');
});

test('the agent skill\'s front matter is valid YAML', () => {
	const skill = read('.well-known/agent-skills/tom-jo-blog/SKILL.md');
	const values = [...skill.split('---')[1].matchAll(/^\w+: (.*)$/gm)].map((match) => JSON.parse(match[1]));

	expect(values).toEqual(['tom-jo-blog', 'Read this site: posts, notes, and more.']);
});

test.describe('in a browser', () => {
	const types = { css: 'text/css', html: 'text/html', js: 'text/javascript', json: 'application/json', svg: 'image/svg+xml' };
	const url = (file) => `https://example.com/sub/${file}`;

	// Serves the built files at the fixture's own address.
	test.beforeEach(async ({ page }) => {
		await page.route('https://example.com/**', (route) => {
			const { pathname } = new URL(route.request().url());
			const file = path.join(output, 'public', decodeURIComponent(pathname).replace(/^\/sub\//, '').replace(/(^|\/)$/, '$1index.html'));

			return fs.existsSync(file)
				? route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file).slice(1)] })
				: route.fulfill({ status: 404, body: '' });
		});
	});

	test('nothing is wider than a phone screen', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 700 });

		for (const file of ['', 'blog/', 'search/?s=second', 'posts/shapes/', 'library/', 'notes/']) {
			await page.goto(url(file));
			expect(await page.evaluate(() => document.documentElement.scrollWidth), file).toBe(320);
		}
	});

	test('a long menu wraps inside the header, and anchors stop below it', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 700 });
		await page.goto(url('posts/shapes/'));

		const header = await page.locator('header').boundingBox();
		const menu = await page.locator('header .menu').boundingBox();

		expect(menu.y).toBeGreaterThanOrEqual(0);
		expect(menu.y + menu.height).toBeLessThanOrEqual(header.height);
		expect((await page.locator('main').boundingBox()).y).toBe(header.height);
	});

	test('search results show the post\'s own day in every time zone', async ({ browser }) => {
		const context = await browser.newContext({ timezoneId: 'America/Los_Angeles' });
		const page = await context.newPage();

		await page.route('https://example.com/**', (route) => {
			const { pathname } = new URL(route.request().url());
			const file = path.join(output, 'public', pathname.replace(/^\/sub\//, '').replace(/\/$/, '/index.html'));

			return route.fulfill({ body: fs.existsSync(file) ? fs.readFileSync(file) : '', contentType: types[path.extname(file).slice(1)] });
		});
		await page.goto(url('search/?s=second'));

		await expect(page.locator('#search-results a.post', { hasText: 'Two' }).locator('.post-day')).toHaveText('Jan 2, 2026');
		await context.close();
	});

	test('the library handles books alike, few per page, and odd letters', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 2000 });
		await page.goto(url('library/'));

		// Three books per batch don't fill a tall screen, so batches load until they do.
		await expect(page.locator('.book')).toHaveCount(7);
		await expect(page.locator('.book-title', { hasText: 'Same' })).toHaveCount(2);
		await expect(page.locator('.book', { hasText: 'No author' }).locator('.book-author')).toHaveCount(0);

		await page.locator('.summary-card', { hasText: 'ΟΔΥΣΣΕΥΣ' }).click();
		await expect(page.locator('.book')).toHaveCount(1);
		await expect(page.locator('.filter-clear')).toBeVisible();
	});

	test('the library keeps the keyboard focus', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 2000 });
		await page.goto(url('library/'));
		await expect(page.locator('.book')).toHaveCount(7);

		const sort = page.locator('.book-sort[data-sort="title"]');

		await sort.press('Enter');
		await expect(sort).toHaveAccessibleName('Title, sorted ascending');
		await expect(sort).toBeFocused();

		const author = page.locator('.book', { hasText: 'Over' }).locator('.book-author');

		await author.press('Enter');
		await expect(page.locator('.book')).toHaveCount(2);
		await expect(author).toBeFocused();

		await expect(page.locator('.filter-clear')).toBeVisible();
		await page.locator('.filter-clear').press('Enter');
		await expect(page.locator('.filter-clear')).toBeHidden();
		await expect(sort).toBeFocused();
	});
});
