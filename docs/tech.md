# tersten: technical notes

## Fixed by the owner

- Cost: zero.
- Hosting: GitHub Pages, on the free github.io address. The repository is public.
- Data: Firestore.
- Browser: Chrome on a computer. Phones should work but are not a target, and nobody is expected to use an iPhone.
- No rejoining.
- No sign-in if it can be avoided. It was avoided.
- Keep it lightweight.

## How it is built

Plain HTML, CSS and JavaScript modules, with no build step and no packages. The Firebase SDK comes from Google's CDN.

| File | Holds |
|---|---|
| [main.js](../main.js) | Firebase config and wiring |
| [app.js](../app.js) | Screens |
| [store.js](../store.js) | Every database read and write |
| [audio.js](../audio.js) | Recording, reversing, playback |
| [firestore.rules](../firestore.rules) | What may be written |

- One Firestore document per lobby, `lobbies/{code}`, holds the whole game, including both recordings as recorded. Reversing happens in the browser.
- Codes run from 100 to 999.
- A lobby is deleted when a player presses leave or closes the page. One untouched for two hours can be taken over, which covers any that are left behind.

## Firebase

- Project `tersten-oyunu`, on the free Spark plan with no billing account.
- Database in `europe-west3` (Frankfurt).

## What having no sign-in means

The database cannot tell players apart. Anyone who reads the public config and guesses a lobby number could read, change or delete that lobby. The rules only limit what can be written, block listing, and stop a third player taking the second seat. Firebase anonymous sign-in would tighten this without adding a login screen.

## Run and publish

- Run locally: serve the folder, for example `python -m http.server`, and open `http://localhost:8000`. Use two browser windows, one of them private, for two players.
- Publish the site: `git push origin creation creation:gh-pages`.
- Publish the rules: `firebase deploy --only firestore`.
