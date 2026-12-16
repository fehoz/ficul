# ficul design notes

These design notes explain why ficul keeps its pbkdf iter report sorted, small and free of runtime dependencies.

Scope: pbkdf iter for checksums and digests, nothing else.

- Deterministic output: findings are sorted before printing.
- No network access and no dependencies.
- Truncated digests are common in UIs but weaker, so the parser treats that case explicitly.
