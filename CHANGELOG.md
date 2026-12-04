# Changelog

## 1.0.0 (not released yet)

- Added: `createExponentialQuery()`: a query as a Solid resource whose source is the variables, the request before
  aborted, the cache tags of the answer as a signal; `exponentialFetcher()` for the same logic without Solid.
- Added: `exponentialWebhookRoute()`, `exponentialPreviewRoute()`, `exponentialPreviewExitRoute()` and
  `previewTokenOf()`: SolidStart routes on the client's webhook receiver and preview handlers.
- Added: `withCacheTagHeaders()`: the CDN tag header of a response, joined over several calls, and never on a preview.
- Added: `richTextHtml()` and `imageProps()`: safe HTML of a rich text for `innerHTML` and the props of an image alias.
