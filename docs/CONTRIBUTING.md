# Contributing

Thanks for helping VANTAGE UAV fly. This project is MIT-licensed and welcomes issues and PRs at
https://github.com/ivansostarko/vantage-uav.

## Ground rules
- **Buildless client.** No bundlers, frameworks or client npm dependencies. ES modules + the three pinned CDN libs.
- **D1 first.** Player data flows through the API; `localStorage` only as the guest/offline mirror.
- **Migrations are append-only**; seeds stay idempotent.
- Match the existing style: 2-space indent, single quotes, semicolons, file-header comment blocks.
- Light theme only — design tokens live at the top of `public/css/main.css`.

## Workflow
1. Fork, branch from `main` (`feat/…`, `fix/…`).
2. `make setup && make db-migrate && make db-seed && make dev`.
3. Make the change; `make check` must pass.
4. Test in-browser (see CLAUDE.md → Testing expectations).
5. PR with a clear description; screenshots for anything visual.

## Good first contributions
- New race tracks or missions (one seed row + catalog mirror).
- New airframes (see `.claude/skills/drone-models/SKILL.md` for the 4-piece checklist).
- More cities in `public/js/config.js`.
- Localisation of UI strings.

## AI-assisted development
The repo ships first-class Claude Code support: `CLAUDE.md` plus skills in `.claude/skills/`.
Agent-authored PRs are welcome under the same review bar as human ones.
