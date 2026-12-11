---
title: The rules and flags left lowered for now
created: 2026-12-01
status: promoted
tags: [house-style]
---

# The rules and flags left lowered for now

Promoted 2026-12-11: the owner chose to fix both ("Both, split by area"). Briefs
[52](../briefs/done/52-farm-loses-its-import-cycles-and-its-client-and-server-assertions.md) and
[53](../briefs/done/53-farms-sim-loses-its-non-null-assertions.md) (Farm),
[54](../briefs/done/54-citadel-loses-its-import-cycles-and-its-source-assertions.md) (Citadel),
[55](../briefs/done/55-hollow-loses-its-import-cycles-and-its-source-assertions.md) (Hollow),
[56](../briefs/done/56-mathquest-loses-its-import-cycles-and-its-source-assertions.md) (MateQuest) and
[57](../briefs/done/57-the-engine-the-tools-and-the-portal-lose-their-source-assertions.md) (engine, tools, portal) take the
source assertions and the cycles, and
[58](../briefs/todo/58-no-circular-and-no-non-null-assertion-are-errors-again.md) turns both rules back to error. The counts
on 2026-12-11 were 39 cycles and 549 source assertions (3,004 more in tests, which brief 58 sets the rule off for).

Until 2026-12-01 each of these sat in its config as a dated comment. The no-comments pass (house style rule 24) took
the comments out, and a lowered rule or a flag left off now keeps its "what turns it back" here. Close an item when the
config is back to the house default; the todo closes with the last one.

- **`.dependency-cruiser.cjs`.** A warning for now (2026-11-11): 37 import cycles, mostly a client panel or system and the module that builds it importing each other (Farm's panels, Citadel's sim-state, renderer and HUD). Each is a cycle between two files, resolved at call time, not at load. When they are untangled, this goes and the rule is an error again.
- **`eslint.config.js`.** A warning for now (2026-11-11): about 600 non-null assertions in source (3,000 more in tests), each one an index access that noUncheckedIndexedAccess makes the compiler ask for. Removing them from a deterministic sim by hand is a job of its own. `npm run lint` caps the warnings, so the number can only go down; when it reaches zero this block goes and the rule is an error again.

Closed: the WebSocket hosts' `n/no-process-env` warning (2026-11-11), by
[brief 46](../briefs/done/46-the-websocket-hosts-take-their-settings-from-config.md) on 2026-12-05. Each host reads
its settings in a `config.ts`, and the block is gone.
