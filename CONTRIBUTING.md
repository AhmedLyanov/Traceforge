# Contributing to Traceforge

Traceforge is currently an individual learning and portfolio project. Contributions should preserve the project's focused MVP scope.

## Working principles

- Read the relevant product and architecture documents before changing system boundaries.
- Keep the first release focused on traces.
- Prefer a small, tested vertical slice over speculative infrastructure.
- Add or update an ADR when a material architecture decision changes.
- Do not add secrets, tokens, personal data, or real production telemetry samples to the repository.
- Include tests for trace reconstruction edge cases.

## Suggested change workflow

1. Open or identify a focused issue.
2. Describe the expected behavior and acceptance criteria.
3. Implement the smallest change that satisfies them.
4. Add unit or integration tests.
5. Update documentation when behavior or contracts change.
6. Verify formatting, linting, type checking, and tests before merging.
