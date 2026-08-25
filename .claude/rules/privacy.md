# Repository privacy boundary

This repository is the **public / git-tracked** half of a two-folder setup. The
other half, `ruflo-project`, is private and local-only and must never be pushed.

## Never commit here
- Work or client material: regulatory analyses, leadership/control panels,
  internal dashboards, anything belonging to an employer or client.
- Credentials of any kind: `.env` files, JWT secrets, API keys, `*.key`, `*.pem`.
- Anything copied out of `ruflo-project` that was not explicitly classified as
  personal and approved for the move.

## Where things go instead
- Machine-local, shared by both folders: `~/.claude/` (CLAUDE.md, rules, agents).
  Never inside either repo, so it cannot be committed.
- Project-specific but private: `CLAUDE.local.md` (gitignored).

## Before committing a newly moved project
Scan it, and if anything looks like work material, stop and ask rather than
committing. When a project's classification is ambiguous, it stays private.
