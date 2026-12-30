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

test('search results link to dated posts', async ({ page }) => {
	await page.goto('/search/?s=lorem');

	const result = page.locator('#search-results a.post').first();

	await expect(result).toHaveAttribute('href', /^\/\d{4}\/\d{2}\/[^/]+\/$/);
	await expect(result.locator('.post-day')).toHaveText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
});

test('search finds all the words in any order', async ({ page }) => {
	await page.goto('/search/?s=' + encodeURIComponent('ipsum lorem'));

	await expect(page.locator('#search-results a.post').first()).toBeVisible();
});

test('search treats straight and curly quotes as a phrase', async ({ page }) => {
	for (const query of ['"lorem ipsum"', '“lorem ipsum”']) {
		await page.goto('/search/?s=' + encodeURIComponent(query));
		await expect(page.locator('#search-results a.post').first()).toBeVisible();
	}

	for (const query of ['"ipsum lorem"', '“ipsum lorem”']) {
		await page.goto('/search/?s=' + encodeURIComponent(query));
		await expect(page.locator('#search-results')).toContainText('No matches found');
	}
});

test('search reports when the index fails to load', async ({ page }) => {
	await page.route('**/_search/**', (route) => route.abort());
	await page.goto('/search/?s=lorem');

	await expect(page.locator('#search-results')).toContainText('Error loading search results');
});
