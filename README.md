# Duel of Mustafar — Anakin vs Obi-Wan

A browser-based lightsaber duel with local and LAN multiplayer, character selection,
Force abilities, cinematic finishers, and optional Saber Focus combat.

## Run the game

1. Install Node.js (LTS version).
2. On Windows, double-click `START_LAN_GAME.bat`; on macOS/Linux use `./START_LAN_GAME.sh`.
3. Open `http://localhost:5500` in your browser.
4. To play over LAN, open the host computer's local IP address on port 5500.

Alternatively, run `npm start` from the project directory (server port defaults
according to `server.js` or your `PORT` environment variable).

## Test the current build

```sh
npm test
```

## History and notes

- `docs/RELEASE_NOTES_ARCHIVE.md`: detailed release notes from the latest original archive.
- `RELEASE_MANIFEST.csv`: the exact archive SHA-256, date source, commit and tag for every available release.
- `RECONSTRUCTED_HISTORY.md`: reconstruction limitations and Git instructions.
- `git tag --list 'releases/*'`: chronological preserved snapshots.

**Note:** Git history was recreated from archived ZIP releases. Commit titles
summarise those releases; these are not recovered original development commits.
