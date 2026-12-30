---
{{- /* Base filename like: 12-17-test-post */ -}}
{{- $base := path.BaseName .Name -}}

{{- /* Month/day from filename, or today for any other name */ -}}
{{- $today := now | time.In "America/Chicago" -}}
{{- $month := $today | time.Format "01" -}}
{{- $day := $today | time.Format "02" -}}
{{- if findRE `^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])-` $base -}}
  {{- $month = substr $base 0 2 -}}
  {{- $day = substr $base 3 2 -}}
{{- end -}}

{{- /* Year from /YYYY/ in path, fallback to current year */ -}}
{{- $year := "" -}}
{{- with (findRE `(^|/)([0-9]{4})(/|$)` .Name 1) -}}
  {{- $year = replaceRE `(^|/)([0-9]{4})(/|$)` `$2` (index . 0) -}}
{{- else -}}
  {{- $year = $today | time.Format "2006" -}}
{{- end -}}

{{- /* Current time in Central US */ -}}
{{- $nowCentral := now | time.In "America/Chicago" -}}
{{- $timePart := $nowCentral | time.Format "15:04:05" -}}
{{- $offsetPart := $nowCentral | time.Format "-07:00" -}}

{{- /* Build a Central timestamp for the FILE date using today's Central clock time */ -}}
{{- $centralStamp := printf "%s-%s-%sT%s%s" $year $month $day $timePart $offsetPart | time.AsTime }}
title: '{{ replaceRE "^[0-9]{2}-[0-9]{2}-" "" $base | humanize | title }}'
date: {{ $centralStamp | time.In "America/Chicago" | time.Format "2006-01-02T15:04:05-07:00" }}
description: ''
draft: true
images:
  - 
categories:
  -
tags:
  -
---
