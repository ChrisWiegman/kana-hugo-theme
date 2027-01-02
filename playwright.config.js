const { defineConfig } = require('@playwright/test');

// E2E_MINIFY=1 serves the dev site as `hugo --minify` would publish it, on its own port.
const minify = Boolean(process.env.E2E_MINIFY);
const url = `http://127.0.0.1:${minify ? 1315 : 1314}`;

module.exports = defineConfig({
	testDir: 'e2e',
	timeout: 30 * 1000,
	projects: [
		{
			name: 'chromium',
			use: { browserName: 'chromium' },
		},
	],
	use: {
		baseURL: url,
		trace: 'on-first-retry',
	},
	webServer: {
		command:
			`hugo server --source dev --port ${new URL(url).port} --disableFastRender --baseURL ${url}${minify ? ' --minify' : ''}`,
		url,
		reuseExistingServer: !process.env.CI,
		timeout: 60 * 1000,
	},
});
