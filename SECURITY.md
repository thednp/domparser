# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 0.3.x   | ✅        |
| < 0.3.0 | ❌        |

## Reporting a Vulnerability

Report vulnerabilities through [GitHub Private Vulnerability Reporting](https://github.com/thednp/domparser/security/advisories/new) on this repository, or open a regular issue if the report contains no exploit details that need to stay private. Please include the version, a minimal reproduction and the impact you expect.

## Scope Notes

`@thednp/domparser` is an HTML parser whose core is inert: parsing never executes markup, touches the network or a live DOM. It is **not** an HTML sanitizer — `filterTags`/`filterAttrs` are an opt-in denylist, URL schemes are not filtered, and serialized output derived from untrusted markup must be sanitized with an allowlist before serving. See the [Security & Sanitization](https://github.com/thednp/domparser/blob/master/README.md#security--sanitization) section of the README for the threat model, per-use-case risk levels and resource limits.

The `@thednp/domparser/load` subpath is the network-capable part of the package: `parsePage` stays inert and offline, while `fetchPage` makes the HTTP request for you. The transport enforces a timeout (30s default), a streamed response-size cap (5MB default), a content-type check (`text/html`, `text/xhtml+xml` and other `text/*` responses are accepted) and an optional URL policy hook — and it never executes markup either: scripts are not run and SPA shells are only detected, never rendered.

If the URL passed to `fetchPage` derives from untrusted input, treat it as an SSRF risk. The `validateUrl` policy hook runs **before** the request and rejects the URL (`url-rejected`) when it returns `false`, but redirects are followed transparently (`redirect: "follow"`) without re-validation — a policy built on the hook alone does not stop a redirect to an internal address. Enforce egress rules at the network layer (ideally a host allowlist you control) and treat `validateUrl` as a first-line check, not as the whole defense. The transport limits are configurable (`timeout`, `maxBytes`).

Content fetched from the network is untrusted markup: it is parsed inertly, but the same sanitization rules apply when you re-serve it (`outerHTML` of an attacker-controlled document is attacker-controlled HTML) or when you hand extracted values to a renderer.
