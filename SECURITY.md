# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 0.3.x   | ✅        |
| < 0.3.0 | ❌        |

## Reporting a Vulnerability

Report vulnerabilities through [GitHub Private Vulnerability Reporting](https://github.com/thednp/domparser/security/advisories/new) on this repository, or open a regular issue if the report contains no exploit details that need to stay private. Please include the version, a minimal reproduction and the impact you expect.

## Scope Notes

`@thednp/domparser` is an inert HTML parser: parsing never executes markup, touches the network or a live DOM. It is **not** an HTML sanitizer — `filterTags`/`filterAttrs` are an opt-in denylist, URL schemes are not filtered, and serialized output derived from untrusted markup must be sanitized with an allowlist before serving. See the [Security & Sanitization](https://github.com/thednp/domparser/blob/master/README.md#security--sanitization) section of the README for the threat model, per-use-case risk levels and resource limits.
