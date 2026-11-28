import type { PixelRecipe } from "../../types";

/** The Balaur, a three-headed serpent dragon, heads to the left. 32 px pixel art, lit from the top-left. */
const recipe: PixelRecipe = {
  name: "enemy/balaur",
  size: 34,
  width: 34,
  height: 30,
  pixels: [
    "..................................",
    "..................................",
    "..................................",
    "......ttttk.......................",
    ".....tammmtk......................",
    ".....tmRmttk......................",
    ".....kmmttttk.....................",
    "......kkkkkmk.....................",
    "...........tmk....................",
    "..........tammk...................",
    ".........tammmtk..................",
    "...ttttk.tmRmttk..................",
    "..tammmttkmmttttk.................",
    "..tmRmttk.kkkkkmmk................",
    "..kmmttttk.....tmmk...............",
    "...kkkkkkktk...kmmmk..............",
    "..........kmk...tmmmk.............",
    "...........kmk..tmmmmttk..........",
    "............kmttammmmmmmtk........",
    ".............tmmmmmmmmmmttk.......",
    "............taammmmmmmmttttk......",
    "...........taammmmmmmmttttttk.....",
    "...........tammmmmmmmtttttttk.....",
    "...........tmmmmmmmmttttttttk.....",
    "...........kmYYYYYaaaaaammmttk....",
    "............kmYYYaaaaaammmttttk...",
    ".............kmYaaaaaammmtkktttk..",
    "..............kmmttttttmmk..kktk..",
    "...............tttkkkkkmtk....k...",
    "...............kkk.....kkk........",
  ],
};

export default recipe;
