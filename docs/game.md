# tersten: how the game works

A two-player voice game for friends who are on a Discord call. The name is written in lowercase.

## Lobby

1. A player enters a name and creates a lobby, which gets a 3-digit number.
2. The friend enters a name and that number.
3. A 5-second countdown starts by itself when the second player joins.
4. There are exactly two players and no spectators.
5. The first A is chosen at random. Roles swap every round.

The browser remembers the player's name.

## Round

| Step | A | B |
|---|---|---|
| 1 | Is reminded to mute on Discord, records up to 5 seconds, listens, then confirms. | Waits. |
| 2 | Can replay the original and the reversed recording. Sees what B is doing. | Hears only the reversed recording, as often as wanted. |
| 3 | Can hear B's recording. | Records an imitation of up to 5 seconds. |
| 4 | Waits. | Plays the imitation backwards and works out the phrase. |
| 5 | Waits. | Types a guess and sends it with one button press. |

- The phrase is not set or written down in advance.
- Recording starts with a tap and stops with a second tap.
- Both players can re-record as often as they like.
- B cannot slow the recording down, give up, or ask A for a new one.
- The mute reminder is never shown before B records.

## Reveal

Everything appears at once. The original recording is at the top, with B's guess on the same screen. All recordings can be played. There is no score.

Each player presses "ready" and can take it back. When both are ready, the next round starts with roles swapped, and the previous recordings are deleted.

## Leaving and disconnecting

There is no rejoining. A player who leaves, reloads or closes the page ends the game, and the other is told and returned to the first screen. The browser asks for confirmation before closing a game in progress.

## Choices made by Claude

The owner can change any of these.

- While B works, A sees one line: listening, recording or writing the guess.
- The mute reminder also appears when A plays the original during the round. The owner's answer was "whoever plays the original is reminded"; it is not shown at the reveal, where nothing is secret.
- A can hear B's recording both as recorded and reversed.
- B must record an imitation before the guess box appears.
- A recording stops by itself at 5 seconds.
