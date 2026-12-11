# LeetCode solution sources

This directory stores committed, per-problem, per-language LeetCode solution
source files so they can be loaded and rendered by the multi-language code
viewer without parsing article bodies.

## Layout

```
public/leetcode-solutions/<identifier>/<identifier>.<ext>
```

- `<identifier>`: the problem's article slug, e.g.
  `0003-longest-substring-without-repeating-characters` (matches the slug
  produced by `pnpm lc:new`).
- `<ext>`: language extension — Go `.go`, Java `.java`, Python `.py`.

## Scope

Each seeded problem contains a solution file for every language its article
actually implements. The 7 sample problems are seeded in Go, and
`0231-power-of-two` additionally ships a Java implementation. Directories
remain ready to accept `.java` / `.py` additions when those implementations
exist — do not invent implementations for unsupported languages.

## Serving

Files under `public/` are static assets served at
`/leetcode-solutions/<identifier>/<identifier>.<ext>` as plain text; they are
not executed or compiled by the server.
