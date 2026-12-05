---
title: The rules and flags left lowered for now
created: 2026-12-01
status: open
tags: [house-style]
---

# The rules and flags left lowered for now

Until 2026-12-01 each of these sat in its config as a dated comment. The no-comments pass (house style rule 24) took
the comments out, and a lowered rule or a flag left off now keeps its "what turns it back" here. Close an item when the
config is back to the house default; the todo closes with the last one.

- **`.dependency-cruiser.cjs`.** A warning for now (2026-11-11): 37 import cycles, mostly a client panel or system and the module that builds it importing each other (Farm's panels, Citadel's sim-state, renderer and HUD). Each is a cycle between two files, resolved at call time, not at load. When they are untangled, this goes and the rule is an error again.
- **`eslint.config.js`.** A warning for now (2026-11-11): about 600 non-null assertions in source (3,000 more in tests), each one an index access that noUncheckedIndexedAccess makes the compiler ask for. Removing them from a deterministic sim by hand is a job of its own. `npm run lint` caps the warnings, so the number can only go down; when it reaches zero this block goes and the rule is an error again.

Closed: the WebSocket hosts' `n/no-process-env` warning (2026-11-11), by
[brief 46](../briefs/done/46-the-websocket-hosts-take-their-settings-from-config.md) on 2026-12-05. Each host reads
its settings in a `config.ts`, and the block is gone.
