/**
 * The one-line subject per recipe, written from its name, today's drawing and the wiki (brief 33). Farm Valley is a
 * top-down farming game: things on the ground are seen from the front at a slight top-down angle, standing on the
 * bottom of the frame. `{box}` becomes the box today's recipe fills, for frames the game lays over another sprite
 * or above a farmer's head, where the position is part of the drawing. `make-scripts.ts` adds the crop note for a
 * frame that isn't square and the house craft rules to every subject it sends.
 *
 * Subjects of derived frames (a clip's later frames) and of kept recipes aren't sent; they say what the frame is.
 */
export const SUBJECTS: Record<string, string> = {
  // Batch 1: crops. A crop is drawn over its farm plot tile, each stage inside the box today's stage fills, so the
  // stages grow up from the same spot. The seed and the ripe crop are also the hotbar and inventory items.
  "crop/carrot/seed": "A just-planted carrot seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/carrot/growing":
    "A young carrot plant: a short orange root top showing above the soil under a small spray of green leaves; {box}.",
  "crop/carrot/mature":
    "A ripe carrot pulled half out of the ground: a fat orange root with a lighter glint, shaded on its right side, under a leafy green top; {box}.",
  "crop/corn/seed": "A just-planted corn seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/corn/growing": "A young corn stalk: a thin upright green stalk with two small pale yellow kernel buds; {box}.",
  "crop/corn/mature":
    "A ripe ear of corn on its stalk: a plump golden-yellow cob with a bright glint and a shaded side, green husk leaves at its base; {box}.",
  "crop/grape/seed": "A just-planted grape seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/grape/growing":
    "A young grape vine: a short green vine with a few leaves and a small cluster of pale purple buds; {box}.",
  "crop/grape/mature":
    "A ripe bunch of purple grapes hanging from a green vine with broad leaves, each grape catching a pink glint on its upper left; {box}.",
  "crop/pumpkin/seed": "A just-planted pumpkin seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/pumpkin/growing": "A young pumpkin vine: a forked green vine with small round leaves, no fruit yet; {box}.",
  "crop/pumpkin/mature":
    "A ripe ribbed orange pumpkin with a short brown stem and a curl of green leaf, its ribs shaded deep red on the right; {box}.",
  "crop/radish/seed": "A just-planted radish seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/radish/growing":
    "A young radish: a small red-brown root top just above the soil under a tuft of dark green leaves; {box}.",
  "crop/radish/mature":
    "A ripe purple-pink radish bulb with a white-pink glint and a thin tail, under a bushy dark green leaf top; {box}.",
  "crop/tomato/seed": "A just-planted tomato seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/tomato/growing": "A young tomato plant: a short green stem with a broad dark green leaf crown; {box}.",
  "crop/tomato/mature":
    "A ripe red tomato with a green star-shaped calyx on top, a bright highlight on its upper left and deep red shading on its right; {box}.",
  "crop/wheat/seed": "A just-planted wheat seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/wheat/growing": "A young wheat plant: a single thin green stalk with two small leaves; {box}.",
  "crop/wheat/mature": "A ripe wheat stalk: a tall green stem topped by a heavy golden ear of grain; {box}.",
  "crop/winter-squash/seed":
    "A just-planted winter squash seed: a two-pixel green sprout on a small brown soil mound; {box}.",
  "crop/winter-squash/growing":
    "A young winter squash vine: a forked green vine with leaves over a small pale tan bud; {box}.",
  "crop/winter-squash/mature":
    "A ripe winter squash: a round pale peach-tan gourd with warm brown shading on its right and a short green stem on top; {box}.",

  // Batch 2: tools, fish and indicators. Tools and fish are hotbar and inventory icons.
  "fish/bass":
    "An inventory icon of a green largemouth bass, side view facing left, a darker back and a dark green tail.",
  "fish/minnow":
    "An inventory icon of a small silver-blue minnow, side view facing left, a slim body with a pale belly.",
  "fish/salmon":
    "An inventory icon of a pink salmon, side view facing left, a coral-pink body with an orange fin and tail.",
  "indicator/follow":
    "A bold yellow arrow pointing straight down with a dark outline, the marker floating over the farmer being followed; {box}.",
  "indicator/hpbar-bg": "The health bar's background: a flat rust-red fill with a dark border.",
  "indicator/hpbar-fill": "The health bar's fill: a flat bright green fill.",
  "indicator/intention-bid":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little raised auction paddle; {box}.",
  "indicator/intention-buy":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little orange shopping bag; {box}.",
  "indicator/intention-chop":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little axe; {box}.",
  "indicator/intention-fish":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little blue fish; {box}.",
  "indicator/intention-harvest":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little wheat sprig; {box}.",
  "indicator/intention-hostile":
    "A tiny red speech bubble with a dark outline and a tail at its lower left, holding an angry cream face; {box}.",
  "indicator/intention-idle":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding three small grey dots; {box}.",
  "indicator/intention-meet":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding two small red marks like a greeting; {box}.",
  "indicator/intention-mine":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little pickaxe; {box}.",
  "indicator/intention-plant":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little green seedling; {box}.",
  "indicator/intention-sell":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little gold coin; {box}.",
  "indicator/intention-sleep":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey letter Z; {box}.",
  "indicator/intention-travel":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey arrow pointing right; {box}.",
  "indicator/intention-water":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little blue water drop; {box}.",
  "indicator/intention-work":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding a little grey hammer head; {box}.",
  "indicator/meet":
    "A tiny cream speech bubble with a dark outline and a tail at its lower left, holding an orange exclamation mark; {box}.",
  "tool/axe":
    "An inventory icon of a woodcutter's axe: a grey steel head with a bright edge on a brown wooden handle, upright.",
  "tool/can":
    "An inventory icon of a grey metal watering can tilted mid-pour, its spout to the left with a few blue water drops falling.",
  "tool/can-held": "A grey metal watering can held level, spout to the left, no water, as a farmer carries it.",
  "tool/fishing-rod":
    "An inventory icon of a long thin brown fishing rod lying diagonally from lower left to upper right, a fine line and a small float at its tip.",
  "tool/hoe": "An inventory icon of a farming hoe: a dark steel blade bent at the top of a long brown wooden handle.",
  "tool/pickaxe": "An inventory icon of a pickaxe: a curved grey steel head across the top of a brown wooden handle.",

  // Batch 3: decorations, the scenery props of the villages, the shore, the sea and the casino.
  "decoration/anchor": "A rusted grey-blue iron ship's anchor standing upright on a pier.",
  "decoration/barrel": "A wooden storage barrel with dark iron hoops, standing upright.",
  "decoration/bird-a":
    "A tiny distant bird in flight seen from below, a dark two-wing silhouette with its wings raised; {box}.",
  "decoration/bird-b": "The bird's second wing frame: the same tiny dark silhouette with its wings lowered.",
  "decoration/blackjack-table":
    "A casino blackjack table seen from above at an angle: a green felt oval with a padded brown rim, cards dealt in a row, short dark legs.",
  "decoration/buoy": "A small red and white harbor buoy with a lamp on top, bobbing in blue water.",
  "decoration/bush": "A round leafy green bush, lit from the top left, darker green on its lower right.",
  "decoration/cairn": "A cairn: a small heap of stacked grey stones, the largest at the bottom.",
  "decoration/casino":
    "A tall casino tower: a narrow building of many lit gold and pink windows, a striped neon crown on its roof.",
  "decoration/casino-hotel":
    "A wide casino hotel block: rows of lit gold windows under a pink roof trim, a cyan glass entrance along the bottom.",
  "decoration/cattail":
    "A clump of cattail reeds at the water's edge: green blades with brown seed heads on tall stems.",
  "decoration/crate": "A square wooden shipping crate with a diagonal brace across its front.",
  "decoration/crowd-stand":
    "A small grandstand: three tiers of grey benches packed with tiny colourful spectators, framed in dark wood.",
  "decoration/dice-table":
    "A casino craps table seen from above at an angle: green felt inside a padded brown rail, two white dice on it, short dark legs.",
  "decoration/duck-a": "A white duck swimming, side view facing left, an orange bill, small blue ripples under it.",
  "decoration/duck-b": "The duck's second paddle frame: the same duck with its ripples shifted.",
  "decoration/fence-art":
    "A short decorative wooden fence section, two rails on brown posts, a small flower on top of each post.",
  "decoration/fern": "A spray of green forest fern fronds fanning out from the ground.",
  "decoration/fish-basket": "A woven wicker fishing creel with a grey lid, standing on the ground.",
  "decoration/fish-blue-a":
    "A small bright blue reef fish swimming, side view facing left, a yellow tail, seen in clear water.",
  "decoration/fish-blue-b":
    "The blue reef fish's second swim frame: the same fish with its tail flicked the other way.",
  "decoration/fish-clown-a":
    "A small orange clownfish swimming, side view facing left, white and dark stripes across its body.",
  "decoration/fish-clown-b": "The clownfish's second swim frame: the same fish with its tail flicked the other way.",
  "decoration/fish-green-a": "A small green reef fish swimming, side view facing left, an orange tail and a dark eye.",
  "decoration/fish-green-b":
    "The green reef fish's second swim frame: the same fish with its tail flicked the other way.",
  "decoration/fish-yellow-a": "A small yellow tang swimming, side view facing left, a pale fin and a dark eye.",
  "decoration/fish-yellow-b": "The yellow tang's second swim frame: the same fish with its tail flicked the other way.",
  "decoration/flour-bag":
    "A stout cream cloth bag of milled flour, tied at the top, an orange mill stamp on its front.",
  "decoration/flower-bed": "A raised wooden planter box full of small red, yellow and purple flowers in green leaves.",
  "decoration/grain-sack": "A plump tan burlap sack of grain, slumped, tied at the neck.",
  "decoration/hay-bale": "A square golden hay bale with darker straw lines, a binding cord around it.",
  "decoration/jelly-a":
    "A small pink-purple jellyfish seen from the side, a round bell over trailing tentacles, swelled open.",
  "decoration/jelly-b": "The jellyfish's second pulse frame: the same jellyfish with its bell squeezed narrower.",
  "decoration/kelp-a": "A tall strand of green kelp rising from the seabed, its fronds leaning to the right.",
  "decoration/kelp-b": "The kelp's second sway frame: the same strand with its fronds leaning to the left.",
  "decoration/lamp-post": "A thin grey iron village lamp post with a glowing yellow lantern on top.",
  "decoration/leaf-a": "A single tiny green leaf drifting in the air, two or three pixels; {box}.",
  "decoration/leaf-autumn": "A single tiny orange autumn leaf drifting in the air, two or three pixels; {box}.",
  "decoration/log-stack": "A stack of cut logs, round end-grain faces toward the viewer, three below and two on top.",
  "decoration/mushroom-cluster": "A ring of small red-capped toadstools with white spots on pale stems.",
  "decoration/ore-cart": "A small mine cart on rails, heaped with grey raw stone, dark iron wheels.",
  "decoration/potted-plant": "A leafy green plant in a terracotta pot.",
  "decoration/ring-post":
    "A boxing ring's corner post: a tall wooden pole with a red padded ball on top on a grey base.",
  "decoration/ring-ropes": "A boxing ring's side: three cream ropes strung between two red padded corner posts.",
  "decoration/roulette":
    "A casino roulette table seen from above at an angle: a round wooden wheel with a red and dark ring around a gold centre, on green felt.",
  "decoration/rubble": "A loose low pile of broken grey quarry stone.",
  "decoration/scarecrow": "A scarecrow on a wooden post: a straw hat, a red shirt with straw at the cuffs, arms out.",
  "decoration/seabed-anemone": "A pink sea anemone on the seabed, its tentacles spread in a cup.",
  "decoration/seabed-crab": "A small red crab on the seabed seen from above, claws raised, legs out to the sides.",
  "decoration/seabed-sand-dollar": "A pale sand dollar lying on the seabed, a five-petal pattern on its face.",
  "decoration/seabed-starfish": "An orange starfish lying on the seabed, five arms spread.",
  "decoration/shell-game":
    "A street shell game: three upturned grey cups on a long wooden table with dark legs, seen from the front.",
  "decoration/signpost": "A small wooden village signpost: a blank board on a single brown post.",
  "decoration/slot-machine":
    "A casino slot machine: a tall grey-blue cabinet with a lit window of reels, a gold coin tray and a side lever.",
  "decoration/stone-lantern": "A carved grey stone shrine lantern with a small lit flame inside its cap.",
  "decoration/torii": "A weathered red torii shrine gate: two posts and two crossbeams, the top one curved.",
  "decoration/turtle-a": "A green sea turtle swimming, seen from above, its flippers stretched forward.",
  "decoration/turtle-b": "The turtle's second swim frame: the same turtle with its flippers swept back.",
  "decoration/volcano":
    "A small volcano: a brown cone with red-orange streaks down its slopes and glowing lava in its crater.",
  "decoration/whale":
    "A dark blue whale surfacing, side view facing left, a long low body and a tail fluke on the right.",
  "decoration/windmill":
    "A small windmill: four cream sails crossed in an X over a short brown tower with a dark door.",

  // Batch 4: structures, the buildings, trees, workshop props and landmarks.
  "structure/anvil": "A grey iron blacksmith's anvil on a dark wooden stump.",
  "structure/auction-podium":
    "An auctioneer's podium: a cream lectern with an orange front panel, narrowing to its base.",
  "structure/big-tree":
    "A big summer oak: a broad round green canopy over a thick brown trunk, standing on a patch of grass.",
  "structure/big-tree-autumn":
    "A big autumn oak: a broad round golden-orange canopy over a thick brown trunk, a few leaves falling.",
  "structure/big-tree-bare":
    "A big bare winter oak: spreading leafless brown branches over a thick trunk, snow at its foot.",
  "structure/big-tree-blossom":
    "A big spring oak in blossom: a broad round green canopy speckled with pink blossoms over a thick brown trunk.",
  "structure/blacksmith":
    "The blacksmith's shop sign: a grey stone signboard with two glowing red marks, on two dark posts over a stone base.",
  "structure/boat": "A small wooden rowboat moored in blue water, seen from above, a seat across its middle.",
  "structure/bush": "A round leafy green berry bush with small red berries, lit from the top left.",
  "structure/bush-autumn": "A round autumn bush of orange and gold leaves with small red berries.",
  "structure/bush-bare": "A bare winter bush: a tangle of leafless brown twigs with a dusting of snow.",
  "structure/bush-blossom": "A round green spring bush covered in small pink blossoms.",
  "structure/campfire": "A campfire: a small ring of grey stones around crossed brown logs with low flames on top.",
  "structure/campfire-a":
    "The campfire's flame, drawn alone over the logs: a small flickering flame, yellow at the core, orange then red at the edges; {box}.",
  "structure/campfire-b": "The campfire flame's second frame: the same flame flickered taller and leaning.",
  "structure/campfire-c": "The campfire flame's third frame: the same flame flickered to the other side.",
  "structure/carpenter":
    "The carpenter's shop sign: a light wooden signboard with nail heads, framed in dark wood, on two dark posts.",
  "structure/carpenter-workshop":
    "A carpenter's workshop: a cream plaster house with a green gable roof, round windows and a tall brown door.",
  "structure/coal-pile": "A heap of black coal lumps with a few glints on the ground.",
  "structure/cottage-aggressive":
    "A farmer's two-storey wooden cottage with an orange shingle roof, a round attic window, two windows and a lit door.",
  "structure/cottage-conservative":
    "A farmer's two-storey wooden cottage with a blue shingle roof, a round attic window, two windows and a lit door.",
  "structure/cottage-hoarder":
    "A farmer's two-storey wooden cottage with a green shingle roof, a round attic window, two windows and a lit door.",
  "structure/cottage-opportunist":
    "A farmer's two-storey wooden cottage with a purple shingle roof, a round attic window, two windows and a lit door.",
  "structure/cottage-pip":
    "A farmer's two-storey wooden cottage with a red shingle roof, a round attic window, two windows and a lit door.",
  "structure/fishing-spot":
    "A fishing spot on open water: three small rings of pale bubbles rising, nothing else; {box}.",
  "structure/fishing-spot-b": "The fishing spot's second frame: the bubbles risen and spread.",
  "structure/fishing-spot-c": "The fishing spot's third frame: the bubbles popping into glints.",
  "structure/forge-fire-a":
    "The forge's fire, drawn alone over the oven's mouth: a low row of flame tongues, yellow at the core, orange at the edges; {box}.",
  "structure/forge-fire-b": "The forge fire's second frame: the same flame tongues flickered higher in the middle.",
  "structure/forge-fire-c": "The forge fire's third frame: the same flame tongues flickered to the side.",
  "structure/forge-house":
    "A blacksmith's forge house: a narrow wooden building with a grey slate roof, a red brick chimney and a sign over the door.",
  "structure/forge-oven":
    "A grey stone forge oven with a wide dark mouth, red-hot rivets above and below, on two stubby legs.",
  "structure/forge-smoke-a":
    "A small puff of grey chimney smoke, drawn alone at the top of the frame, with a thin wisp trailing down; {box}.",
  "structure/forge-smoke-b": "The forge smoke's second frame: the same puff risen and widened.",
  "structure/forge-smoke-c": "The forge smoke's third frame: the same puff risen further and thinning.",
  "structure/fountain": "A small grey stone village fountain with a basin of blue water and a spout on top.",
  "structure/fruit-tree":
    "A small fruit tree: a round green canopy dotted with red and orange fruit over a short brown trunk.",
  "structure/fruit-tree-autumn":
    "A small fruit tree in autumn: a round orange and gold canopy over a short brown trunk.",
  "structure/fruit-tree-bare": "A small bare fruit tree in winter: leafless brown branches with a dusting of snow.",
  "structure/fruit-tree-blossom":
    "A small fruit tree in spring blossom: a round green canopy covered in pink and white flowers.",
  "structure/grindstone": "A round grey grindstone wheel on a wooden frame with splayed legs.",
  "structure/heritage-ruin":
    "The crumbling remains of an old grey stone watchtower, its top broken off, moss at its foot.",
  "structure/heritage-statue": "A worn grey stone statue of a robed figure on a stepped plinth.",
  "structure/heritage-stones": "An ancient dolmen: grey standing stones capped by a flat stone, on a patch of grass.",
  "structure/home":
    "A farmhouse: a cream gabled roof with a round attic window over a two-storey brown wooden house with two windows and a door.",
  "structure/ice-marker": "A cluster of pale blue ice crystals jutting from the ground, marking a frozen pond.",
  "structure/ingot-rack": "A small wooden rack holding grey metal ingots in a row.",
  "structure/log-pile": "A pile of cut brown logs, round end-grain faces toward the viewer.",
  "structure/lumber-rack": "A wooden lumber rack: tall pale planks leaning against a frame.",
  "structure/market-wall":
    "The market's notice wall: a wooden board framed in dark wood with orange price tags pinned on it, on two posts.",
  "structure/mill":
    "The mill's shop sign: a small wooden board with orange marks under a yellow grain-sack top, on two posts.",
  "structure/mushroom-marker":
    "A big orange mushroom with a pale spot on its cap and a thin green stem, marking a mushroom grove.",
  "structure/notice-board": "A village notice board: a cream paper notice pinned to a small wooden board on one post.",
  "structure/plank-stack": "A neat stack of sawn wooden planks lying flat, pale tops with dark edges.",
  "structure/quench-tub": "A blacksmith's quench tub: a wooden barrel tub full of dark blue water.",
  "structure/sawhorse": "A wooden sawhorse: a beam on four splayed legs.",
  "structure/sawpit": "A sawpit: a log laid over a dark pit framed in timber, a stack of boards below.",
  "structure/shavings-pile": "A low heap of pale wood shavings and sawdust.",
  "structure/shopkeeper": "A market stall: a yellow cloth awning over a wooden counter with orange goods on display.",
  "structure/shrine": "A small grey stone shrine arch with a candle flame burning inside, grass at its foot.",
  "structure/stone": "A grey boulder, lit from the top left, darker blue-grey on its lower right.",
  "structure/tent": "A traveller's canvas tent: a cream triangle with an open red flap, pegged on grass.",
  "structure/tool-rack": "A wooden wall rack hanging three tools: a hoe, a shovel and a rake.",
  "structure/tree": "A summer tree: a round green canopy over a short brown trunk, lit from the top left.",
  "structure/tree-autumn": "An autumn tree: a round orange canopy over a short brown trunk.",
  "structure/tree-bare": "A bare winter tree: leafless brown branches with snow on their tips.",
  "structure/tree-blossom": "A spring tree: a round green canopy with pink blossoms over a short brown trunk.",
  "structure/waterfall":
    "A waterfall: a column of dark blue water falling between mossy grey cliff edges into a pool of white foam.",
  "structure/waterfall-a":
    "The waterfall's falling streak, drawn alone over the water: a narrow column of blue water with cyan glints, white foam at its foot; {box}.",
  "structure/waterfall-b": "The falling streak's second frame: the same column with its glints stepped one row down.",
  "structure/waterfall-c": "The falling streak's third frame: the glints stepped one more row down.",
  "structure/weather-antenna": "A tall thin grey radio antenna mast with crossbars, on a small grey base.",
  "structure/weather-beacon-a":
    "The weather beacon's lamp, drawn alone at the top of the mast: a small glowing yellow and orange light; {box}.",
  "structure/weather-beacon-b": "The beacon's blink frame: the lamp alone, one orange pixel.",
  "structure/weather-station":
    "A weather station: a wide grey-blue building with a slate gabled roof, two lit yellow windows and a brown door.",
  "structure/well": "A village well: a grey stone ring with a wooden crossbeam and a hanging bucket.",
  "structure/workbench": "A carpenter's workbench: a pale wooden top on two dark legs.",
};
