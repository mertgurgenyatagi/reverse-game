# How this project is run

## Questionnaires come before implementation

Do not start implementing until the owner says they are satisfied with the questionnaires.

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

## Branches

`main`, then `development` branched from it, then `questionnaires` branched from `development`. Questionnaire work happens on `questionnaires`.
