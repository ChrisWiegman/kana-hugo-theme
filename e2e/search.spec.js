const { test, expect } = require('@playwright/test');

test('search lists matching posts', async ({ page }) => {
	await page.goto('/search/?s=lorem');

	await expect(page.locator('#search-term')).toHaveText('lorem');
	const results = page.locator('#search-results a.post');

	await expect(results.first()).toBeVisible();
	expect(Number(await page.locator('#search-count').textContent())).toBe(await results.count());
});

test('search reports when nothing matches', async ({ page }) => {
	await page.goto('/search/?s=zzzz-no-such-content');

	await expect(page.locator('#search-results')).toContainText('No matches found');
	await expect(page.locator('#search-count')).toHaveText('0');
});

test('search without a query redirects to the blog', async ({ page }) => {
	await page.goto('/search/');

	await expect(page).toHaveURL(/\/blog\/$/);
});

test('search query is shown as text, not markup', async ({ page }) => {
	await page.goto('/search/?s=' + encodeURIComponent('<b>lorem</b>'));

	await expect(page.locator('#search-term')).toHaveText('<b>lorem</b>');
	await expect(page.locator('#search-term b')).toHaveCount(0);
});

test('search matches quotes, numeric tags, and surrounding spaces', async ({ page }) => {
	const entry = { categories: null, contents: '', date: '2026-01-01T00:00:00Z', kind: 'post', tags: null };

	await page.route('**/index.json', (route) => route.fulfill({
		json: [
			{ ...entry, title: 'Quotes', contents: 'It’s a “curly” page', permalink: '/quotes/' },
			{ ...entry, title: 'Numeric tag', tags: [2026], permalink: '/numeric/' },
			{ ...entry, title: 'Single tag', tags: 'solo', permalink: '/single/' },
		],
	}));

	for (const [query, title] of [['it\'s', 'Quotes'], ['"curly"', 'Quotes'], ['2026', 'Numeric tag'], [' solo ', 'Single tag']]) {
		await page.goto('/search/?s=' + encodeURIComponent(query));
		await expect(page.locator('#search-results .post-title')).toHaveText([title]);
	}
});
