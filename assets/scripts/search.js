(function() {
	'use strict';

	// Get search query from URL parameter
	const searchQuery = getUrlParam('s').trim();
	const searchInput = document.getElementById('search');
	const searchTerm = document.getElementById('search-term');
	const searchCount = document.getElementById('search-count');
	const searchResults = document.getElementById('search-results');

	const clientUrl = searchResults && searchResults.dataset.client;
	const fallbackUrl = (searchResults && searchResults.dataset.fallback) || '/';

	if (!searchResults) return;

	if (!searchQuery) {
		window.location.assign(fallbackUrl);
		return;
	}

	// Set search query in UI
	if (searchInput) searchInput.value = searchQuery;

	if (searchTerm) searchTerm.textContent = searchQuery;

	// Execute search
	executeSearch(searchQuery);

	// Hugo's search client is an ES module, so it's loaded with import().
	async function executeSearch(query) {
		try {
			const { createSearch } = await import(clientUrl);
			// The client only treats straight quotes as a phrase; phone keyboards type curly ones.
			const { total, results } = await createSearch().search(query.replace(/[\u201c\u201d]/g, '"'), {
				limit: Number.MAX_SAFE_INTEGER,
			});

			if (searchCount) searchCount.textContent = total;

			if (total > 0) {
				populateResults(results);
			} else {
				searchResults.innerHTML = '<p>No matches found</p>';
			}
		} catch (error) {
			// eslint-disable-next-line no-console
			console.error('Search error:', error);
			searchResults.innerHTML = '<p>Error loading search results</p>';
		}
	}

	function populateResults(results) {
		const template = document.getElementById('search-result-template').innerHTML;
		const fragment = document.createDocumentFragment();

		results.forEach((result, index) => {
			const html = render(template, {
				key: index,
				title: escapeHtml(result.title || ''),
				link: escapeHtml(result.url || ''),
				date: escapeHtml(displayDate(result.meta && result.meta.date)),
			});

			const wrapper = document.createElement('div');

			wrapper.innerHTML = html;
			fragment.appendChild(wrapper.firstElementChild);
		});

		searchResults.appendChild(fragment);
	}

	// Shows the day as written in the post, whatever time zone the reader is in.
	function displayDate(value) {
		const date = new Date(String(value).slice(0, 10));

		if (isNaN(date)) return '';

		const options = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };

		try {
			return date.toLocaleDateString(document.documentElement.lang || undefined, options);
		} catch {
			// The site's language isn't one the browser can parse.
			return date.toLocaleDateString(undefined, options);
		}
	}

	function escapeHtml(value) {
		return String(value)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/'/g, '&#39;');
	}

	function getUrlParam(name) {
		const params = new URLSearchParams(window.location.search);

		return params.get(name) || '';
	}

	function render(templateString, data) {
		let result = templateString;

		// Handle conditionals: ${ isset key }content${ end }
		const conditionalPattern = /\$\{\s*isset\s+([a-zA-Z]*)\s*\}(.*?)\$\{\s*end\s*\}/g;

		result = result.replace(conditionalPattern, (match, key, content) => {
			return data[key] ? content : '';
		});

		// Replace simple variables: ${key}
		Object.keys(data).forEach((key) => {
			const pattern = new RegExp('\\$\\{\\s*' + key + '\\s*\\}', 'g');

			result = result.replace(pattern, () => data[key]);
		});

		return result;
	}
})();
