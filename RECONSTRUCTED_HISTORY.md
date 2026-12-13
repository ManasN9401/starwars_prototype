# Reconstructed Git history

This repository contains **97 available chronological source archives**, from the original Anakin vs Obi-Wan prototype to Duel of Mustafar Elite v1.97.

Each release was reconstructed as one Git commit and one annotated `releases/...` tag. The source ZIP filenames and SHA-256 hashes are recorded in `RELEASE_MANIFEST.csv`.

The original releases did not contain a Git repository. **These are recreated commits**, not original development metadata. Reconstructed Git author and committer identity: Manas Nath <manasnath0902@gmail.com>, at the user’s request; this is not evidence of the original author metadata. The Git commit timestamps come from the latest ZIP member modification time for each source archive (some were adjusted by seconds to preserve release order), not proven original authoring times.

The early ZIPs nested the game inside varying folder names. Those common top-level wrappers were stripped in Git so every historical version checks out at the repository root; file contents were not edited.

Some intermediate version numbers are unavailable. No missing builds were invented. Two v1.83 archives were preserved as distinct chronological snapshots.

## Browse releases

```sh
git log --oneline --decorate
git tag --list "releases/*"
git switch --detach releases/001-petct-saber-duel-anakin-vs-obiwan
git switch main
```

The current `main` branch adds maintenance files, the `.gitignore`, and a shorter README. All historical release tags point to their original reconstructed snapshots.

The commit and tag attribution was corrected to `Manas Nath <manasnath0902@gmail.com>`. Every rewritten commit has the same file tree, subject, body and timestamps as its source in the previous archive. `AUTHOR_EMAIL_COMMIT_MAP.csv` maps old reconstructed commit IDs to corrected IDs. The change affects Git IDs but not game files.
