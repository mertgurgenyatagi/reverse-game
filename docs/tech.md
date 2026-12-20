# tersten: technical constraints and notes

## Fixed by the owner

- Cost: zero.
- Hosting: GitHub Pages, on the free github.io address. The repository may be public.
- Data: Firestore.
- Browser: Chrome. At least one player uses an iPhone.

## Current state

- No code yet.
- No Firebase project yet. Create one when implementation starts.
- The Firebase CLI (15.24.0) is installed and signed in (checked 2026-12-20).

## Proposals from Claude, not yet tested

- Store the recordings inside Firestore documents. Five seconds of compressed audio is far below the 1 MiB document limit, and Cloud Storage for Firebase needs a billing account.
- Reverse the audio in the browser with the Web Audio API.
- Test recording and playback between an iPhone and another device early. Chrome on iPhone uses Apple's browser engine, so audio formats may differ.
- A 3-digit code gives only 1,000 lobbies and is easy to guess. That is probably acceptable for a game among friends; the security rules should still limit a lobby to two players.
