# Drive Access Manager

[繁體中文](README.zh-TW.md)

Manage who can open which folder in a Google shared drive **from one spreadsheet**: assign each person a level, preview the effect, confirm, and the script updates Google Drive and logs every change. Built with Google Apps Script, with no server and no paid services.

I use it to run a volunteer team's shared drive. This repository is a sanitized version; every name, email and folder here is fictional.

## The problem

An event team of volunteers, leads and outside partners shares one drive that also holds budgets and payroll. Sharing folders by hand made it hard to answer three questions: who can see what, did we remove everyone who left, and will this change lock someone out?

## How it works

```mermaid
flowchart LR
  P[People<br/>team + level] --> C{Compare with<br/>Google Drive}
  F[Folders<br/>role per level] --> C
  E[Exceptions] --> C
  C --> S[Summary of changes]
  S --> H{{Person confirms}}
  H --> A[1 Grant<br/>2 Restrict<br/>3 Remove]
  A --> L[(Audit log)]
```

Each level gets one role on its own team's folders and another on everyone else's. A team lead can edit their own folder and view the others; a volunteer can only view their own.

## Designed to fail safely

Mistakes here either expose confidential files or lock people out, so most of the design is about what the script refuses to do.

| Risk | Safeguard |
|---|---|
| Changing access by accident | Editing the sheet does nothing until someone reviews a summary and confirms |
| Locking people out midway | Access is granted first, then folders are restricted, then extra access is removed |
| Removing outside partners | People who are not on the list are never touched |
| Hiding a document people rely on | Selected files are "additive": access can be added, never removed |
| A typo revoking someone's access | Unknown levels, roles or statuses stop the whole run |
| Two people running it at once | A lock allows one run at a time |
| Not knowing what happened | Every preview and change is logged with before, after and result |

## In use

From 1 to 21 December 2026, the live version managed 16 accounts across 25 folders. Its log shows 11 applied runs with 543 successful changes and one failure.

Preparing this public version exposed two flaws in the live one: a mistyped status or level silently removed access, and newly detected folders were written with misaligned columns. Both are fixed here and covered by tests.

## Try it

```bash
npm test       # 13 tests, Node 20+, no dependencies
npm run demo   # apply access for a fictional team and print the log
```

The tests run the real source files against an in-memory drive that models permission inheritance and restricted folders.

## My role

I defined the access levels, the rules for exceptions and outside partners, and the preview-and-confirm flow, and I run the system for the team. The code was written in collaboration with Claude (Anthropic).

## Limitations

- Removing a row stops managing that person; to revoke access, set their status to `停用` (inactive).
- Outside partners keep the access they already have, including on newly restricted folders, so review those folders by hand.
- Only top-level folders are detected automatically. Subfolders need a row of their own to differ from their parent.
- The interface is in Traditional Chinese.

See [docs/setup.md](docs/setup.md) to install it. Start reading the code at [`02_sync.gs`](src/02_sync.gs).
