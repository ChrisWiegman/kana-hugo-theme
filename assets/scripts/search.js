(function() {
	'use strict';

	// Get search query from URL parameter
	const searchQuery = getUrlParam('s').trim();
	const searchInput = document.getElementById('search');
	const searchTerm = document.getElementById('search-term');
	const searchCount = document.getElementById('search-count');
	const searchResults = document.getElementById('search-results');

	const indexUrl = (searchResults && searchResults.dataset.index) || '/index.json';
	const fallbackUrl = (searchResults && searchResults.dataset.fallback) || '/';
	const locale = document.documentElement.lang || undefined;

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

	function executeSearch(query) {
		fetch(indexUrl)
			.then((response) => {
				if (!response.ok) throw new Error('HTTP ' + response.status);

				return response.json();
			})
			.then((data) => {
				const results = search(data, query);

				if (searchCount) {
					searchCount.textContent = results.length;
				}

				if (results.length > 0) {
					populateResults(results);
				} else {
					searchResults.innerHTML = '<p>No matches found</p>';
				}
			})
			.catch((error) => {
				// eslint-disable-next-line no-console
				console.error('Search error:', error);
				searchResults.innerHTML = '<p>Error loading search results</p>';
			});
	}

	// Lowercase, with curly quotes made straight, since Hugo curls the ones in page text.
	function normalize(value) {
		return String(value === null || value === undefined ? '' : value)
			.toLowerCase()
			.replace(/[\u2018\u2019]/g, '\'')
			.replace(/[\u201c\u201d]/g, '"');
	}

	function search(pages, query) {
		const needle = normalize(query);
		const matches = (value) => normalize(value).includes(needle);
		// Tags and categories can be numbers (2026), a single value, or missing.
		const listMatches = (values) => [].concat(values).some(matches);
		const results = [];

		pages.forEach((page) => {
			let score = 0;

			if (matches(page.title)) score += 0.8;

			if (matches(page.contents)) score += 0.5;

			if (listMatches(page.tags)) score += 0.3;

			if (listMatches(page.categories)) score += 0.3;

			if (score > 0) {
				results.push({ item: page, score: score });
			}
		});

		// Sort by score (highest first)
		results.sort((a, b) => b.score - a.score);

		return results;
	}

	function populateResults(results) {
		const template = document.getElementById('search-result-template').innerHTML;
		const fragment = document.createDocumentFragment();
		const dateFormat = new Intl.DateTimeFormat(locale, {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
		});

		results.forEach((result, index) => {
			const date = new Date(result.item.date);
			const displayDate = isNaN(date) ? '' : dateFormat.format(date);
			const html = render(template, {
				key: index,
				title: escapeHtml(result.item.title || ''),
				link: escapeHtml(result.item.permalink || ''),
				date: escapeHtml(displayDate),
			});

			const wrapper = document.createElement('div');

			wrapper.innerHTML = html;
			fragment.appendChild(wrapper.firstElementChild);
		});

		searchResults.appendChild(fragment);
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
