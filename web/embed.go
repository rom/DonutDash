// Package web embeds the browser client into the server binary.
package web

import "embed"

//go:embed index.html css js i18n fonts vendor img manifest.webmanifest
var FS embed.FS
