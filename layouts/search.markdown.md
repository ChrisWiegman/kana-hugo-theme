{{- if partial "agents/enabled.html" . }}{{- partial "llms/frontmatter.html" . }}

# {{ .Title }}

Search this site by requesting {{ .Permalink }}?s=your+query in a browser. Results are rendered client-side.{{ with site.Home.OutputFormats.Get "json" }} To search without a browser, fetch {{ .Permalink }}, a JSON index of every page and post.{{ end }}
{{ end }}