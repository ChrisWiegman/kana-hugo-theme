const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, expect } = require('@playwright/test');

// Builds e2e/fixture once and checks the files it publishes.
let output;

const read = (file) => fs.readFileSync(path.join(output, 'public', file), 'utf8');

test.beforeAll(() => {
	output = fs.mkdtempSync(path.join(os.tmpdir(), 'kana-fixture-'));

	execFileSync('hugo', [
		'--source', path.join(__dirname, 'fixture'),
		'--destination', path.join(output, 'public'),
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
