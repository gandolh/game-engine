export const HIGHLIGHT_THRESHOLD = 0.7;

export const BUBBLE_SHOW_TICKS = 10;

export const INTENTION_KIND_TO_GLYPH: Readonly<Record<string, string>> = {
  plant: "indicator/intention-plant",
  water: "indicator/intention-water",
  harvest: "indicator/intention-harvest",
  sell: "indicator/intention-sell",
  buy: "indicator/intention-buy",
  travel: "indicator/intention-travel",
  sleep: "indicator/intention-sleep",
  fish: "indicator/intention-fish",
  bid: "indicator/intention-bid",
  meet: "indicator/intention-meet",
  refill: "indicator/intention-water",
  chop: "indicator/intention-chop",
  mine: "indicator/intention-mine",
  work: "indicator/intention-work",
  idle: "indicator/intention-idle",

  challenge: "indicator/intention-hostile",
};

export const DECORATION_LABELS: Record<string, { label: string; description: string }> = {
  "decoration/barrel": { label: "Barrel", description: "A storage barrel. Just scenery." },
  "decoration/crate": { label: "Crate", description: "A wooden crate. Just scenery." },
  "decoration/potted-plant": { label: "Potted plant", description: "A potted plant. Just scenery." },
  "decoration/lamp-post": { label: "Lamp post", description: "Lights the village at night. Just scenery." },
  "decoration/signpost": { label: "Signpost", description: "A village signpost. Just scenery." },
  "decoration/hay-bale": { label: "Hay bale", description: "A bale of hay. Just scenery." },
  "decoration/bush": { label: "Bush", description: "A leafy bush. Just scenery." },
  "decoration/log-stack": { label: "Log stack", description: "Stacked logs. Just scenery." },
  "decoration/stone-lantern": {
    label: "Stone lantern",
    description: "A carved shrine lantern, its flame ever-lit. Just scenery.",
  },
  "decoration/torii": {
    label: "Shrine gate",
    description: "A weathered red gate marking the sacred ground. Just scenery.",
  },
  "decoration/buoy": { label: "Buoy", description: "A floating harbor marker bobbing in the swell. Just scenery." },
  "decoration/fish-basket": { label: "Fish basket", description: "A woven creel of the day's catch. Just scenery." },
  "decoration/anchor": { label: "Anchor", description: "A rusted iron anchor resting on the pier. Just scenery." },
  "decoration/mushroom-cluster": { label: "Mushrooms", description: "A ring of red-capped toadstools. Just scenery." },
  "decoration/fern": { label: "Fern", description: "A spray of leafy forest fronds. Just scenery." },
  "decoration/ore-cart": { label: "Ore cart", description: "A minecart heaped with raw stone. Just scenery." },
  "decoration/rubble": { label: "Rubble", description: "A loose pile of broken quarry stone. Just scenery." },
  "decoration/grain-sack": { label: "Grain sack", description: "A plump sack of grain for the mill. Just scenery." },
  "decoration/flour-bag": { label: "Flour bag", description: "A stout bag of milled flour. Just scenery." },
  "decoration/cattail": { label: "Cattails", description: "Water-edge reeds swaying by the pond. Just scenery." },
  "decoration/cairn": { label: "Cairn", description: "A stacked-stone marker beside the old relics. Just scenery." },
  "structure/heritage-stones": {
    label: "Standing stones",
    description: "An ancient dolmen ring, a relic of an older age. Just a landmark.",
  },
  "structure/heritage-ruin": {
    label: "Ruined tower",
    description: "The crumbling remains of an old watchtower. Just a landmark.",
  },
  "structure/heritage-statue": {
    label: "Weathered statue",
    description: "A worn monument to someone long forgotten. Just a landmark.",
  },
  "structure/waterfall": {
    label: "Waterfall",
    description: "Water tumbles down a mossy cliff into the sea. A scenic landmark.",
  },

  "structure/tent": {
    label: "Campsite tent",
    description: "A traveller's tent. Sleep here when caught far from home and you wake fully rested.",
  },
  "structure/campfire": {
    label: "Campfire",
    description: "A crackling campfire warms the campsite. Sleep here to wake rested.",
  },
};

export const EVENT_SNAPSHOT_CAP = 30;

export const MAX_WEALTH_ROWS = 500;
