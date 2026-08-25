# Local runbook: split personal / work across `needafavor` and `ruflo-project`

Hand this to a Claude Code session started **on your local machine, in the parent
folder that contains both `needafavor` and `ruflo-project`.** The move cannot run
from a cloud session — cloud containers only ever have this repo.

> Work project names are deliberately omitted from this file because this repo is
> public. Classify from the folder contents when you run it.

## Target architecture

| Layer | Location | Shared by both folders? | In git? |
|---|---|---|---|
| Instructions, rules, agents, model routing | `~/.claude/` | Yes | Never |
| Auto-memory | one dir via `autoMemoryDirectory` | Yes | Never |
| Personal projects + project config | `needafavor/` | — | Yes, pushed |
| Work projects | `ruflo-project/` | — | Local-only git |

Everything shared lives in `~/.claude/`, which sits outside both repos. That is
what lets the two folders share knowledge without work material ever being able
to reach the public repo.

## Phase 0 — safety net, before anything else

```bash
cd ruflo-project
git init                 # local only — never add a remote
printf '.env\n.env.*\n*.key\n*.pem\nnode_modules/\n' >> .gitignore
git add -A && git commit -m "Snapshot before personal/work split"
cp -a ~/.claude ~/.claude.backup-$(date +%Y%m%d)
```

## Phase 1 — shared knowledge layer

1. `~/.claude/CLAUDE.md` — instructions loaded in every project.
2. `~/.claude/rules/*.md` — promote general rules out of `ruflo-project/.claude/rules/`.
3. `~/.claude/agents/` — copy `ruflo-project/.claude/agents/*.md` here.
4. `~/.claude/settings.json` — the piece that actually unifies memory. Auto-memory
   is per-repository by default, so without this the two folders remember separately:

```json
{
  "autoMemoryDirectory": "~/.claude/shared-memory",
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "haiku" }
}
```

**Haiku delegation.** `CLAUDE_CODE_SUBAGENT_MODEL=haiku` routes all subagents to
Haiku. Per-agent override is `model: haiku` in agent frontmatter. `Explore`
already defaults to Haiku. There is no `agentModels` settings key — that is an
open feature request, not a shipped feature.

**Caveman mode.** Already committed here at `.claude/rules/caveman.md`; copy it to
`~/.claude/rules/` to make it apply in both folders. Realistic expectation:
measured ~8.5% output-token savings in JetBrains' testing across 86 tasks, against
an advertised 65%. Style win more than cost win.

## Phase 2 — lock `ruflo-project` private

```bash
cd ruflo-project
git remote          # must print nothing
cat > .git/hooks/pre-push <<'EOF'
#!/bin/sh
echo "ruflo-project is private — push blocked by design." >&2
exit 1
EOF
chmod +x .git/hooks/pre-push
```

## Phase 3 — ruflo stack

```bash
cd needafavor
npx ruflo@latest init wizard
claude mcp add claude-flow -- npx ruflo@latest mcp start
```

Then, inside a session:

```
/plugin marketplace add ruvnet/ruflo
/plugin install ruflo-core@ruflo
/plugin install ruflo-swarm@ruflo
/plugin install ruflo-rag-memory@ruflo
```

`init` may overwrite the `CLAUDE.md` and `.claude/settings.json` committed here —
diff before accepting, and keep `.claude/rules/privacy.md`.

Skills and account plugins need no migration: they sync from the Anthropic
account and are already active on every machine.

## Phase 4 — inventory, then get approval

List every project in `ruflo-project`, propose personal/work per project with the
evidence, and confirm before moving anything. Ambiguous ⇒ stays private.

## Phase 5 — move, one project at a time

```bash
git -C ruflo-project mv <project> ../needafavor/<project>
git -C ruflo-project commit -m "Move <project> to needafavor (personal)"
git -C needafavor add <project> && git -C needafavor commit -m "Add <project> from ruflo-project"
```

Check `git -C needafavor diff --cached --name-only` before every commit, and grep
the moved tree for employer/client references and secrets.

## Verification

1. `/context` in each folder lists the same `~/.claude/` memory files — proves sharing.
2. Replies are terse in both folders.
3. A subagent task reports Haiku.
4. `/plugin` lists the three ruflo plugins; `/mcp` shows `claude-flow` connected.
5. `git push` inside `ruflo-project` is rejected.
6. `npm run build` in `needafavor` still passes.

## Rollback

`git -C ruflo-project reset --hard <phase-0-commit>` and `~/.claude.backup-<date>`.
