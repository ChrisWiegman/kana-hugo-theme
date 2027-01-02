(function() {
	'use strict';

	const searchResults = document.getElementById('search-results');

	if (!searchResults) return;

	const searchQuery = (new URLSearchParams(window.location.search).get('s') || '').trim();

	if (!searchQuery) {
		window.location.assign(searchResults.dataset.fallback || '/');
		return;
	}

	const searchInput = document.getElementById('search');
	const searchTerm = document.getElementById('search-term');
	const searchCount = document.getElementById('search-count');

	// Set search query in UI
	if (searchInput) searchInput.value = searchQuery;

	if (searchTerm) searchTerm.textContent = searchQuery;

	// Execute search
	executeSearch(searchQuery);

	// Hugo's search client is an ES module, so it's loaded with import().
	async function executeSearch(query) {
		try {
			const { createSearch } = await import(searchResults.dataset.client);
			// The client only treats straight quotes as a phrase; phone keyboards type curly ones.
			const { total, results } = await createSearch().search(query.replace(/[\u201c\u201d]/g, '"'), {
				limit: Number.MAX_SAFE_INTEGER,
			});

			if (searchCount) searchCount.textContent = total;

			if (total > 0) {
				searchResults.append(...results.map(resultLink));
			} else {
				searchResults.append(make('p', '', 'No matches found'));
			}
		} catch (error) {
			// eslint-disable-next-line no-console
			console.error('Search error:', error);
			searchResults.replaceChildren(make('p', '', 'Error loading search results'));
		}
	}

	function make(tag, className, text) {
		const element = document.createElement(tag);

		if (className) element.className = className;

		element.textContent = text;

		return element;
	}

	// Mirrors layouts/_partials/post-item.html.
	function resultLink(result) {
		const link = make('a', 'post', '');

		link.href = result.url;
		link.append(
			make('h3', 'post-title', result.title || ''),
			' ',
			make('span', 'post-day', displayDate(result.meta && result.meta.date)),
		);

		return link;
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
})();
