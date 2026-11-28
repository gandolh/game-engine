import type { PixelRecipe } from "../../types";

/** The Zmeu, a green dragon facing left, wing up, tail behind. 32 px pixel art, lit from the top-left. */
const recipe: PixelRecipe = {
  name: "enemy/dragon",
  size: 40,
  width: 40,
  height: 26,
  pixels: [
    "........................................",
    "........................................",
    "..........kkk...........................",
    ".....GGGGGmk..............tk............",
    "...GGggmmmmmk............tGmtk..........",
    "...GmgmRRmmmk...........tGGmmGk.........",
    "..GmmmmmmmmGGk.........tGGGmGk..........",
    ".GmmGGmmmmGGGmk.......tGGGtGGk..........",
    ".kkkkGmmmGGGGmmk.....tGGGttGk...........",
    ".....kkkkGGmmmGGk...kGGYtttk............",
    ".........kmmmGGk.GGGgggmmmYk............",
    "..........GmGGGgGgggggmmmmmmk...........",
    "..........kGGGgggggggmmmmmmmmk..........",
    "...........kGgggggggmmmmmmmmmGk.........",
    "............GggggggmmmmmmmmmGGGk........",
    "............GgggggmmmmmmmmmGGGGk........",
    "............GggggmmmmmmmmmGGGGGk........",
    "............kgggmmmmmmmmmGGGGGGk........",
    ".............kYYYYYggggggggmmmGmk.......",
    "..............kYYYggggggggmmmGmmmGk.....",
    "...............GYggggggggmmmgkmmmmGGk...",
    "...............Ggmkkkkkkkkggk.kkkGGGGk..",
    "...............Gmk........Gmk....kkkGk..",
    "...............Gmk........Gmk.......k...",
    "..............GmGGk......GmGGk..........",
    "..............kkkkk......kkkkk..........",
  ],
};

export default recipe;
