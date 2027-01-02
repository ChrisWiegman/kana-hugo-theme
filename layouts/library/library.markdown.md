{{- $books := slice -}}
{{- with site.GetPage "books" }}{{ $books = sort (.Resources.ByType "page") "Title" }}{{ end -}}
{{- partial "llms/frontmatter.html" . }}

# {{ .Title }}
{{ with partial "llms/content.html" . }}
{{ . }}
{{ end }}
{{ len $books }} books. Ratings are out of 5; dates are when each book was finished.

{{ range $books -}}
{{- $finished := slice -}}
{{- range partial "books/finished.html" . | collections.Reverse }}{{ $finished = $finished | append (.Format "2006-01-02") }}{{ end -}}
- {{ .Title }}{{ with partial "books/author.html" . }} by {{ . }}{{ end }}{{ with partial "books/rating.html" . }} — {{ . }}/5{{ end }}{{ with $finished }} — finished {{ delimit . ", " }}{{ end }}{{ with .Params.reference.isbn }} — ISBN {{ . }}{{ end }}
{{ end -}}
