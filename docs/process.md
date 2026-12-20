# How this project is run

## Questionnaires (finished)

Implementation waited until the owner was satisfied, which they confirmed on 2026-12-20 after round 5. The format is kept here in case more rounds are wanted.

- Each round has 10 simple, standalone questions, with no body text that asks more.
- The page is [questionnaires/shell.html](questionnaires/shell.html). For a new round, edit only its JSON data block.
- It is shown as a private artifact, republished to the same address each round: https://claude.ai/artifact/4FLavbgprPLSZgb4gD3q73
- The owner answers, copies everything and pastes it into the chat.
- Save each round to its own file in [questionnaires/](questionnaires/), then base the next round on the answers.

## Docupdate

After every fifth questionnaire, or when the owner says "do docupdate":

- Update [README.md](../README.md).
- Create or update the documents in this folder.

The README stays brief, mostly points elsewhere, and works as a handover.

## Rules

- Never use brainstorming.
- Use Playwright only when the owner explicitly asks.
- Keep everything lightweight.

## Branches

- `main`: the initial commit only, so far.
- `development`: branched from `main`. Has the planning documents merged in.
- `questionnaires`: branched from `development`. The planning work, now merged.
- `creation`: branched from `development`. Implementation happens here.
- `gh-pages`: what the live site is served from. Push `creation` to it to publish.
