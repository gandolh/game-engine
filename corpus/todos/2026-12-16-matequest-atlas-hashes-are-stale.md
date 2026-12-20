# MateQuest's committed atlas hashes are stale

status: promoted
promoted: 2026-12-20 to [Task 70](../briefs/todo/70-matequests-atlas-hashes-match-the-cook-and-a-test-keeps-them.md): the cause is a4cbc871's comment cleanup in the hashed recipe sources; the fresh manifests get committed and a test keeps them current.
created: 2026-12-16
context: seen in passing while building [brief 64](../briefs/done/64-farms-tool-cursors-are-cooked-files.md) (its
outcome, "Seen in passing").

## What happens

`npm run atlas` rewrites `games/mathquest/client/public/atlas/combat.json` and `index.json` with new hashes and no
pixel change, with or without brief 64's code. So the committed manifests don't match what the cook writes today, and
any brief that runs the atlas cook carries an unrelated MateQuest diff it has to leave out.

## To check first

Run `npm run atlas` on a clean tree and confirm the two files are the only MateQuest change and that the sheets'
pixels are identical. Then find which input moved the hash (a recipe, the cook's hashing, a config) before committing
the new manifests.
