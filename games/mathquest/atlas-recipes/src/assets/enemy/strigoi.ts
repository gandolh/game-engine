import type { PixelRecipe } from "../../types";

/** The Strigoi, a pale undead in a ragged cloak, facing left: the agent's drawing the owner picked in the blind
 *  trial of 2026-11-28. 32 px pixel art, lit from the top-left. */
const recipe: PixelRecipe = {
  name: "enemy/strigoi",
  size: 32,
  width: 32,
  height: 32,
  pixels: [
    "................................",
    "................................",
    "...........kkkk.................",
    "..........kpBBBk................",
    ".........kpBBBBk..kk............",
    "........l#vpBBBk.kWk............",
    "........l#vvBBBkkWWk............",
    "........lvRvLBBkkWrWk...........",
    ".......lvvvLvBk.kWrrWk..........",
    "........lvLvLBk.kWrrWWk.........",
    "........k#vLLBkkWWrWWKk.........",
    ".........lvLlBkpWWWBKKk.........",
    "..........kMpBBBBBBBBKk.........",
    ".......kkkMpppBBBBBBKKk.........",
    ".....kkMppBkppBBBBBBKKk.........",
    "....kMppBBkMppBBBBBBBKkk........",
    "...kpBBkk.kMppBBBBBBBKkk........",
    ".lvvLl....kMpppkBBBBBKkk........",
    ".v#vL.....kMpppkBBBBBpkKk.......",
    ".v.v.L....kMpppkBBpkBpkKk.......",
    ".L.v.l....kppppkBBpkBpkKk.......",
    ".l.L.....kpppppkBBpkBpkKKk......",
    ".........kpppppkBBpkBpkKKk......",
    ".........kppppkBBBpkBpkKKk......",
    ".........kppppkBBBpkBBpkKKk.....",
    "........kpppppkBBBBpkBpkKKk.....",
    "........kpppppkBBBBpkBpkKKk.....",
    "........kpppppkBBBBpkBpkKKKk....",
    ".......kppppppkBBBBpkBpkKKKk....",
    ".......kpBk.kBBk.kBBk.kKk.......",
    "........klvvL..kk...lLl.........",
    "........lv#vvl.....lLLLl........",
  ],
};

export default recipe;
