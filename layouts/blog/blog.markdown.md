{{- if partial "agents/enabled.html" . }}{{- $posts := partial "llms/posts.html" . -}}
{{- partial "llms/frontmatter.html" . }}

# {{ .Title }}
{{ with partial "llms/content.html" . }}
{{ . }}
{{ end }}
{{- range $posts.GroupByDate "2006" }}
## {{ partial "year.html" .Key }}

{{ range .Pages -}}
- [{{ .Title }}]({{ partial "llms/url.html" . }}){{ partial "llms/date.html" . }}
{{ end -}}
{{ end -}}
{{ end }}