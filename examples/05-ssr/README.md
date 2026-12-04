# 05: Server-side rendering

**Shows:** `createExponentialQuery()` under Solid's server build, with `renderToStringAsync()` and `<Suspense>`.

```bash
npm run build && npm run examples -- 05
```

- The query runs on the server; `<Suspense>` waits for it, the HTML holds the rendered text, and Solid serializes the
  answer into a `<script>` so the browser hydrates without asking again.
- The example writes what JSX compiles to (`createComponent(Suspense, ...)`), because the package's examples run
  without Solid's compiler. In an app you write `<Suspense><Page alias="about" /></Suspense>`.
- **Limit:** on the server, `cacheTags()` stays `[]` (Solid's server build does not re-run computations). Tag the
  response in a server function with `withCacheTagHeaders()` (example 06).
- This example runs without `--conditions=browser` (its first line says `// node-conditions: server`).
