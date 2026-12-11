import type { With } from "@engine/core";
import type { GameEntity } from "../../components";

export type ActingFarmer = With<GameEntity, "fsm" | "intentions" | "inventory">;

export type PlotEntity = With<GameEntity, "plot">;

export interface ActContext {
  plotsByOwner: Map<number, PlotEntity[]>;
  occupiedByOwner: Map<number, Set<string>>;
  featuresByTile: Map<string, GameEntity>;
  fountainByRegion: Map<string, GameEntity>;
  bubbleTiles: ReadonlySet<string>;
  blacksmithId: number | undefined;
  marketWallId: number | undefined;
  shopkeeperId: number | undefined;
}
