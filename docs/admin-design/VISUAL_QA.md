# Visual QA

## Status

**Not yet executed in an authenticated browser session on this branch.**

Required evidence (pending local run):

| Viewport | Status |
|----------|--------|
| 1440 | PENDING |
| 1280 | PENDING |
| 768 | PENDING |
| 390 | PENDING |

## Checklist to run (owner session)

1. Login as OWNER against disposable local API.
2. Open `/admin` — sticky topbar, command search, collapse sidebar.
3. Open `/admin/ai-studio/seo-intelligence` — Disinab content inside unified shell.
4. Verify RTL: sidebar on inline-start, cmd panel alignment, tables.
5. Mobile drawer open/close + focus.
6. Theme toggle light/dark.
7. Capture screenshots under `.local/visual-qa/` (gitignored).

Do not mark browser acceptance PASS until the above exists.
