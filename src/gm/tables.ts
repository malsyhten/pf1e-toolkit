/**
 * tables.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-gm-screen plugin (phase 4 of the
 * merge), unchanged apart from import paths.
 */
/**
 * tables.ts
 *
 * All authored content for the NPC generator lives here as small tables,
 * combined at roll time for combinatorial variety (see npcGenerator.ts).
 *
 * Legal note: every syllable/name/line below is original, invented for this
 * plugin — none of it is copied from a Pathfinder rulebook or Archives of
 * Nethys. The four "flavors" (Wayfarer/Imperial/Northern/Gothic) evoke
 * real-world linguistic textures without reusing any
 * published Product Identity — same rule this file's own comment must keep
 * following if it's ever extended. In particular: no place or family name
 * from the Carrion Crown books, however well a Gothic-sounding one would
 * fit.
 *
 * Coherence (2026-09-28): rolls used to be fully independent, which is how a
 * beggar came out "a power in their small pond" quoting ledger interest. Most
 * entries now carry a few mood tags from one small vocabulary (`Tag`), and a
 * role carries the tags of its trade; the generator weights each later roll by
 * how many tags it shares with what's already been rolled. That biases rather
 * than filters -- an untagged or off-mood entry still turns up, just less
 * often -- so the tables stay as varied as they were.
 */

/** The one tag vocabulary every table below draws on. Keep it small: a tag only earns its place if
 * roles, traits *and* quotes all have entries that plausibly share it. */
export type Tag =
	| "grim" // death-weary, fatalistic
	| "warm" // kind, welcoming, protective
	| "wary" // suspicious, secretive, watchful
	| "wry" // dry humour, sarcasm
	| "coin" // money, debts, bargaining
	| "faith" // devotion, superstition, warding
	| "dead" // graves, corpses, the trade of death
	| "lore" // books, old stories, knowing things
	| "hard" // tough, violent, threatening
	| "proud" // status, authority, rules
	| "timid"; // nervous, fearful, apologetic

/** One rollable line of prose plus the moods it leans toward. */
export interface Entry {
	text: string;
	tags?: Tag[];
}

function e(text: string, ...tags: Tag[]): Entry {
	return tags.length ? { text, tags } : { text };
}

/** Which gender a name ending reads as. "n" endings suit anyone. */
export type NameGender = "m" | "f" | "n";

export interface NameFlavor {
	id: string;
	label: string;
	/** Relative odds of this flavor when nothing pins it. */
	weight: number;
	firstStarts: string[];
	/** Split by how the finished name reads, so a rolled name can follow the rolled gender. */
	firstEnds: Record<NameGender, string[]>;
	/** Full surnames/epithets — not split into fragments, these read better whole. */
	surnames: string[];
}

export const NAME_FLAVORS: NameFlavor[] = [
	{
		id: "wayfarer",
		label: "Wayfarer-style",
		weight: 2,
		firstStarts: ["Ma", "Ri", "Sa", "Ve", "Zo", "Ka", "Ni", "Ori", "Ysa", "Dra", "Mi", "Lu", "Sze", "Rada", "Te", "Vas"],
		firstEnds: {
			m: ["osel", "olek", "ovel", "adin", "andro", "eno", "imir"],
			f: ["rielle", "shka", "vela", "ianna", "ushka", "asha", "enka", "irka", "ola"],
			n: ["eth", "riel", "vanya", "oska", "ari"],
		},
		surnames: [
			"Redwagon", "Copperkettle", "Ashveil", "Nine-Rings", "Farlantern",
			"Coinwhistle", "Blackscarf", "Emberdance", "Longroad", "Silverkey",
			"Wanderfoot", "Duskribbon", "Moonwheel", "Crowstep", "Thistlecoat",
			"Saltpalm", "Gildenspoke", "Nightmarket",
		],
	},
	{
		id: "imperial",
		label: "Imperial-style",
		weight: 2,
		firstStarts: ["Ca", "Ju", "Ma", "Ser", "Ti", "Val", "Cor", "Fla", "Oct", "Aur", "Lu", "Pris", "Dem", "Hel", "Quin", "Sab"],
		firstEnds: {
			m: ["ius", "ianus", "orin", "avius", "andus", "ellus", "estus", "urnus", "arius", "ico"],
			f: ["ella", "ina", "ora", "iana", "entia", "olia", "icia", "illa"],
			n: ["ian", "ael", "is"],
		},
		surnames: [
			"Brasswall", "Ironford", "Stonewright", "Highgate", "Marblecourt",
			"Greycolumn", "Oldbridge", "Fairweather", "Redledger", "Truelance",
			"Ashenrod", "Whitehall", "Goldseal", "Lawspar", "Vellumhand",
			"Quietcourt", "Stonewarrant", "Highclerk",
		],
	},
	{
		id: "northern",
		label: "Northern-style",
		weight: 1,
		firstStarts: ["Bjo", "Grim", "Hal", "Ost", "Rag", "Sve", "Thor", "Ulf", "Vik", "Ing", "Hjal", "Sig", "Tor", "Gud", "Ein", "Bryn"],
		firstEnds: {
			m: ["rn", "gard", "ulf", "vald", "mund", "rik", "nar", "sten", "vik", "grim", "borg", "holm"],
			f: ["hild", "dis", "ryd", "run", "veig", "frid", "unn", "gerd"],
			n: ["fast", "ey", "ar"],
		},
		surnames: [
			"Frostbeard", "Oarbreaker", "Snowfeld", "Wolfmantle", "Stormprow",
			"Icehollow", "Bearclaw", "Longwinter", "Graniteshield", "Ravenmark",
			"Hollowaxe", "Deepfjord", "Coldhearth", "Seafarrow", "Hammerdrift",
			"Palebanner", "Nordkeel", "Winterthane",
		],
	},
	{
		// Added 2026-09-11. The campaign is set in gothic country, and the other three
		// flavors are all from elsewhere -- this is the one a rolled villager most often ought to be,
		// hence (since 2026-09-28) the heaviest weight.
		id: "gothic",
		label: "Gothic-style",
		weight: 6,
		firstStarts: ["Ada", "Bela", "Cris", "Doru", "Eme", "Iva", "Lasz", "Mira", "Rasz", "Vla", "Anka", "Bogo", "Fen", "Ilka", "Petr", "Zev"],
		firstEnds: {
			m: ["mir", "dor", "slav", "vek", "omir", "zin", "arny", "o", "ek"],
			f: ["ovna", "enka", "ika", "ostra", "ina", "ulya", "ishka", "eta", "ya"],
			n: ["escu", "an", "el"],
		},
		surnames: [
			"Vasilor", "Grimmond", "Ravenstead", "Hollowmoor", "Ashkevar",
			"Draskov", "Mournfield", "Pelzer", "Kravitch", "Sorrowmere",
			"Vintescu", "Bleakmere", "Candlewick", "Morvescu", "Osterhaus",
			"Winterlend", "Grauveld", "Marrowick", "Lenkova", "Tarnhollow",
			"Brask", "Oderin",
		],
	},
];

export type Gender = "male" | "female" | "other";

/** Weighted flat table — 4 male, 4 female, 2 other entries gives a 40/40/20 split without needing real weights. */
const GENDER_ROLLS: Gender[] = ["male", "male", "male", "male", "female", "female", "female", "female", "other", "other"];

export const GENDERS: Gender[] = ["male", "female", "other"];

/** Rolls a gender, optionally only from `allowed` (keeping the table's own split among what's left). */
export function rollGender(allowed: Gender[] = GENDERS): Gender {
	const pool = GENDER_ROLLS.filter((g) => allowed.includes(g));
	const from = pool.length ? pool : GENDER_ROLLS;
	return from[Math.floor(Math.random() * from.length)];
}

/** Which name endings suit a gender: their own plus the neutral ones, or all of them for "other". */
export function endingsFor(gender: Gender): NameGender[] {
	if (gender === "male") return ["m", "n"];
	if (gender === "female") return ["f", "n"];
	return ["m", "f", "n"];
}

/** The genders a name with this ending reads as fitting -- the inverse of `endingsFor`. */
export function gendersFor(ending: NameGender): Gender[] {
	if (ending === "m") return ["male", "other"];
	if (ending === "f") return ["female", "other"];
	return GENDERS;
}

/** `{parental}` in a trait resolves by gender at display time, so a locked personality still reads
 * right when the gender is rerolled under it. */
export function resolveGendered(text: string, gender: Gender): string {
	const parental = gender === "male" ? "paternal" : gender === "female" ? "maternal" : "parental";
	return text.replace(/\{parental\}/g, parental);
}

export const CORE_TRAITS: Entry[] = [
	e("gruff but soft-hearted", "warm", "hard"), e("relentlessly cheerful", "warm"),
	e("quietly paranoid", "wary", "timid"), e("coolly aloof", "proud", "wary"),
	e("nervously talkative", "timid"), e("unshakably calm"), e("prone to sudden anger", "hard"),
	e("warmly {parental}", "warm"), e("dry and sarcastic", "wry"), e("wide-eyed and earnest", "warm", "timid"),
	e("stubbornly proud", "proud"), e("self-deprecating", "wry", "timid"), e("brusque and efficient", "hard"),
	e("dreamy and distractible", "lore"), e("fiercely loyal", "warm", "hard"), e("coldly calculating", "coin", "wary"),
	e("easily flattered", "proud"), e("deeply superstitious", "faith", "timid"), e("restless and impatient"),
	e("unnervingly polite", "wary"),
	// Added 2026-09-11 — leaning further into the campaign's gothic register.
	e("grimly practical", "grim"), e("prone to long, uncomfortable silences", "grim", "wary"),
	e("gently condescending", "proud", "lore"), e("openly sentimental", "warm"),
	e("suspicious of outsiders on principle", "wary"), e("generous past the point of sense", "warm"),
	e("sharp-tongued and quick to bargain", "coin", "wry"), e("weary but unfailingly kind", "warm", "grim"),
	e("theatrical about everything", "proud"), e("rigidly devout", "faith"),
	e("bitterly funny about hard things", "wry", "grim"), e("eager to please anyone in authority", "timid"),
	e("watchful and slow to speak", "wary"), e("boastful about small accomplishments", "proud"),
	e("tender with children, curt with everyone else", "warm", "hard"), e("certain the worst is always coming", "grim", "timid"),
	// Added 2026-09-28.
	e("cheerfully morbid", "grim", "wry"), e("fussy about rules and proper forms", "proud", "lore"),
	e("hungry for gossip, and generous with it", "wry"), e("courteous in a way that keeps you at arm's length", "wary", "proud"),
	e("quick to laugh, quicker to take offence", "hard", "wry"), e("bone-tired and past caring who knows it", "grim"),
	e("pious in public, practical in private", "faith", "coin"), e("a born haggler who loses gracefully", "coin", "warm"),
	e("brave only when someone is watching", "proud", "timid"), e("absent-minded about everything except the work", "lore"),
];

export const QUIRKS: Entry[] = [
	e("taps out rhythms with their fingers constantly"), e("collects small shiny objects, calls them 'lucky'", "faith"),
	e("never makes direct eye contact", "timid"), e("narrates mundane tasks under their breath"),
	e("always smells faintly of a specific herb or spice"), e("corrects people's grammar mid-conversation", "lore", "proud"),
	e("keeps a running tally of favors owed and given", "coin"), e("hums the same three notes when thinking"),
	e("refuses to sit with their back to a door", "wary", "hard"), e("collects other people's spare buttons and thread"),
	e("speaks to animals as if they understand every word", "warm"), e("always has a half-eaten snack nearby"),
	e("flinches at loud, sudden laughter", "timid"), e("sketches faces on any scrap of paper within reach", "lore"),
	e("insists on shaking hands twice when greeting"), e("counts steps out loud without noticing"),
	e("wears the same lucky item regardless of weather or occasion", "faith"), e("apologizes reflexively, even when not at fault", "timid"),
	e("finishes other people's sentences, often incorrectly"), e("keeps a small locked box no one is allowed to open", "wary"),
	// Added 2026-09-11.
	e("makes a warding sign at every mention of the dead", "faith", "dead"), e("keeps their coat on indoors, always", "wary"),
	e("checks the sky before answering any question", "faith"), e("carries a small bell they say turns bad luck aside", "faith"),
	e("repeats the last word you said, quietly, before replying"), e("never speaks a dead person's name aloud", "dead", "faith"),
	e("wipes their hands on a rag every few minutes"), e("asks your name three times and still gets it wrong"),
	e("whistles only when frightened", "timid"), e("keeps a tally of days since something they won't name", "grim"),
	e("touches iron when passing a graveyard", "faith", "dead"), e("eats standing up, never sitting"),
	e("slips into the third person when nervous", "timid"), e("leaves one candle burning even in daylight", "faith"),
	e("folds and refolds a letter they never send", "grim"), e("measures everything in hand-spans"),
	// Added 2026-09-28.
	e("bites every coin they are handed", "coin"), e("keeps a sprig of dried garlic in a buttonhole", "faith"),
	e("quotes old sermons, slightly wrong", "faith", "lore"), e("cracks their knuckles one at a time before answering", "hard"),
	e("hums funeral hymns while working", "dead", "grim"), e("polishes the same small knife while they talk", "hard", "wary"),
	e("writes everything down in a cramped little book", "lore"), e("tells the same joke to every stranger", "wry", "warm"),
	e("won't cross running water after dark", "faith", "timid"), e("salts the doorstep every evening", "faith"),
	e("laughs quietly at nothing when a room goes still", "grim"), e("keeps a dead relative's pipe clenched, unlit", "dead"),
];

export const MOTIVATIONS_FEARS: Entry[] = [
	e("fears open water and avoids boats entirely", "timid"), e("driven by an old, unpaid debt", "coin"),
	e("fiercely protective of a younger sibling or ward", "warm"), e("haunted by a promise made to someone now dead", "dead", "grim"),
	e("desperate to prove themselves to a disapproving parent", "proud"), e("terrified of being forgotten after death", "dead", "timid"),
	e("secretly funding someone else's education or freedom", "warm", "coin"), e("afraid of small enclosed spaces", "timid"),
	e("chasing a rumor about a long-lost relative", "lore"), e("motivated by simple, uncomplicated greed", "coin"),
	e("trying to outrun a reputation from another town", "wary"), e("fears large dogs after a childhood incident", "timid"),
	e("quietly saving up to buy back a family heirloom", "coin", "warm"), e("driven by guilt over a past failure to help someone", "grim"),
	e("afraid of being exposed as a fraud in their trade", "timid", "wary"), e("protective of a secret they don't fully understand", "wary", "lore"),
	e("motivated by loyalty to a mentor who has since disappeared", "lore", "warm"), e("fears the dark specifically, not danger in general", "timid"),
	e("trying to earn enough to leave town for good", "coin"), e("haunted by a recurring dream they won't discuss", "grim"),
	// Added 2026-09-11.
	e("convinced someone in the family is cursed, and hiding it", "faith", "wary"), e("wants only to be left alone, and can't be", "wary"),
	e("fears being buried before they are properly dead", "dead", "timid"), e("saving for a headstone for an unmarked grave", "dead", "warm"),
	e("unsettled by bells rung at the wrong hour", "faith"), e("wants the town to finally respect their trade", "proud"),
	e("searching for a sibling who walked into the fog years ago", "grim"), e("keeps a debt ledger no one else knows about", "coin", "wary"),
	e("afraid a childhood lie cost someone their life", "grim"), e("determined to see a rival quietly ruined", "hard", "coin"),
	e("nursing a grudge against the local magistrate", "hard"), e("fears their own temper more than any monster", "hard"),
	e("buying passage out for their children, not themselves", "warm", "coin"), e("believes they were promised to something as an infant", "faith", "grim"),
	e("means to die somewhere warm, and says so often", "wry"), e("afraid of mirrors, and can't explain why", "timid"),
	// Added 2026-09-28.
	e("means to sit on the town council before they die", "proud"), e("wants a proper apprentice and can't keep one", "lore", "warm"),
	e("owes a favour to someone they have never seen", "wary", "coin"), e("determined to learn what really happened to their spouse", "grim", "lore"),
	e("hoards medicines against a sickness they're sure is coming", "timid"), e("wants to be the one who finally tells the truth about something", "lore"),
];

export const BUILDS: string[] = [
	"tall and rail-thin", "short and stocky", "broad-shouldered and heavyset",
	"lean and wiry", "of unremarkable average build", "small and quick-moving",
	"tall and stooped", "thick-armed and barrel-chested", "slight and narrow-shouldered",
	"tall and gaunt", "compact and muscular", "soft and round",
	"long-limbed and gangly", "short and powerfully built", "willowy and long-necked",
	"stocky with a pronounced limp", "broad-hipped and sturdy", "thin to the point of frailty",
	"medium build gone slightly to fat", "tall and imposingly straight-backed",
	// Added 2026-09-11.
	"wiry with a wrestler's neck", "plump and soft-handed", "tall enough to stoop through doorways",
	"square and slab-sided", "bird-boned and quick", "hunched around an old back injury",
	"rangy and loose-jointed", "short-legged and broad-footed", "sturdy as a fence post",
	"whittled down by a long illness", "thick-waisted and slow-moving", "narrow and sharp-elbowed",
	"built like someone who lifts for a living", "soft-bellied but surprisingly strong",
	// Added 2026-09-28.
	"stooped and bony, all knuckles and elbows", "solid and unhurried, like a church door",
];

export interface HairEntry {
	text: string;
	/** Facial hair. Left out of a woman's rolls: it reads as a generator slip far more often than as a choice. */
	beard?: true;
}

function hair(text: string, beard = false): HairEntry {
	return beard ? { text, beard: true } : { text };
}

export const HAIR_FEATURES: HairEntry[] = [
	hair("close-cropped grey hair"), hair("a wild dark mane, rarely combed"), hair("a neat, oiled part"),
	hair("a shaved head"), hair("long hair kept in a single braid"), hair("thinning hair combed over"),
	hair("a shock of prematurely white hair"), hair("short hair hidden under a cap or scarf"),
	hair("curly hair escaping a loose tie"), hair("a receding hairline and close beard", true),
	hair("hair dyed an unnatural color"), hair("a topknot held with a plain pin"),
	hair("hair cropped short and uneven, self-cut"), hair("long hair silvering at the temples"),
	hair("a thick, well-groomed beard", true), hair("patchy stubble, never quite shaved", true),
	hair("hair hidden entirely under a hood"), hair("tight curls cropped close to the scalp"),
	hair("a single long lock left to grow, the rest shorn"), hair("hair bleached pale by sun and salt"),
	// Added 2026-09-11.
	hair("lank hair that never looks quite dry"), hair("a widow's peak and a severe centre part"),
	hair("hair pinned up under a mourning veil"), hair("a beard gone yellow at the corners of the mouth", true),
	hair("iron-grey hair cut like a soldier's"), hair("fine, flyaway hair that won't stay put"),
	hair("braids wound tight against the scalp"), hair("a fringe cut crookedly across the brow"),
	hair("hair the colour of wet straw"), hair("sidewhiskers grown out of fashion", true),
	hair("a patch of scalp scarred bare"), hair("hair kept long to hide a missing ear"),
	hair("a plait threaded with a scrap of black ribbon"), hair("hair shorn close, and a fresh razor nick"),
	// Added 2026-09-28.
	hair("a grey beard braided into two forks", true), hair("hair scraped back so tight it pulls at the eyes"),
	hair("a wig a shade too dark to be believed"), hair("a single white streak through dark hair"),
];

export const NOTABLE_FEATURES: Entry[] = [
	e("a faded scar across one eyebrow", "hard"), e("ink-stained fingers", "lore"), e("a missing fingertip"),
	e("a tattoo peeking out from a sleeve"), e("a crooked nose, badly reset once", "hard"),
	e("calluses that mark a specific trade"), e("a burn scar along one forearm", "hard"),
	e("mismatched eyes, one lighter than the other"), e("a chipped front tooth"),
	e("a birthmark shaped like nothing in particular"), e("weather-beaten skin, older than their years"),
	e("a limp favored on damp days"), e("a voice roughened by old smoke or shouting"),
	e("nails bitten down to nothing", "timid"), e("an old brand, mostly faded", "hard", "wary"),
	e("a habit of keeping one hand near a hidden pocket", "wary", "coin"), e("ears pierced many times over"),
	e("a spray of freckles across the nose"), e("posture bent from years of manual labor"),
	e("unusually clean, well-kept hands for their trade", "proud"),
	// Added 2026-09-11.
	e("fingernails rimmed with grave-dirt", "dead"), e("a persistent cough they wave away", "grim"),
	e("a wedding ring worn on a cord, not a finger", "grim", "warm"), e("one eye clouded over, milk-pale"),
	e("hands that shake until they are given work", "timid"), e("a smell of lamp oil and wet wool"),
	e("teeth stained by a bitter local tea"), e("a puckered bite-scar on the wrist", "grim"),
	e("an ear notched like a poacher's mark", "wary"), e("eyebrows singed off and growing back"),
	e("a sagging pocket that clinks when they move", "coin"), e("a string of cheap wooden prayer beads, well worn", "faith"),
	e("knuckles swollen from cold and labour"), e("a tremor in the left hand, worse at night", "timid"),
	// Added 2026-09-28.
	e("a smell of vinegar with something sweeter underneath", "dead"), e("spectacles mended with twine", "lore"),
	e("a signet ring worn smooth", "proud", "coin"), e("a holy symbol under the collar, touched often", "faith"),
	e("old rope-burn scars across both palms", "hard", "dead"), e("a gold tooth they like to show", "coin", "proud"),
	e("a pale band where a ring used to be", "grim"), e("chalk dust in every crease of their coat", "lore"),
	e("a black mourning armband, frayed with long wear", "dead", "grim"), e("a knife scar that splits one lip", "hard"),
];

export const QUOTES: Entry[] = [
	e("\"You get used to the smell. Eventually. Mostly.\"", "dead", "wry"),
	e("\"I didn't say it was a good plan. I said it was the plan we have.\"", "wry"),
	e("\"Trust is a loan. I charge interest.\"", "coin"),
	e("\"Everyone's got a price. Mine's just embarrassing to say out loud.\"", "coin", "wry"),
	e("\"I've buried better people for worse reasons.\"", "dead", "grim"),
	e("\"Don't mistake my patience for forgiveness.\"", "hard"),
	e("\"You want the truth, or you want to feel better?\"", "grim"),
	e("\"Luck's just debt you haven't paid off yet.\"", "coin", "wry"),
	e("\"I stopped asking 'why me' around the third time.\"", "wry", "grim"),
	e("\"Nobody important ever knocks. It's always the important ones who don't.\"", "wry"),
	e("\"I'll help. Doesn't mean I have to like it.\"", "wry"),
	e("\"Careful — I bite when I'm cornered, and I'm always a little cornered.\"", "hard", "wary"),
	e("\"You learn more from what people don't say.\"", "wary", "lore"),
	e("\"That's not a threat. I don't make threats. That's a forecast.\"", "hard"),
	e("\"I've made peace with most of my mistakes. The rest visit on Sundays.\"", "wry", "grim"),
	e("\"Kindness is cheap. I still charge for it.\"", "coin"),
	e("\"Ask me again when I've had less to drink and more to lose.\"", "wry"),
	e("\"I don't believe in fate. I believe in preparation and spite.\"", "hard", "wry"),
	// Added 2026-09-11 — more of the "villager who knows something" register the campaign keeps needing.
	e("\"We don't talk about that house. You shouldn't either.\"", "wary", "faith"),
	e("\"Bury them deep and mark it well. That's all the mercy there is.\"", "dead", "grim"),
	e("\"You're the third lot through here this month. The others didn't come back this way.\"", "grim", "wary"),
	e("\"Ask the old women. They remember what the records lost.\"", "lore"),
	e("\"I lock my door at dusk. So should you.\"", "wary", "timid"),
	e("\"Whatever you heard, it's worse, and it's older.\"", "lore", "grim"),
	e("\"I don't charge for advice. Nobody takes it anyway.\"", "wry"),
	e("\"Storm's coming. Or something. The dogs know first.\"", "faith"),
	e("\"I've no quarrel with you. Let's keep it that neat.\"", "wary"),
	e("\"The papers said one thing. My eyes said another. I trust my eyes.\"", "lore", "wary"),
	e("\"If you're hungry I'll feed you. If you're trouble I never saw your face.\"", "warm", "wary"),
	e("\"My father worked this ground, and his. It's owed us nothing yet.\"", "proud"),
	e("\"Pay me now, or pay me later at a rate neither of us enjoys.\"", "coin"),
	e("\"Don't thank me yet. Thank me when you're back over the bridge.\"", "grim", "warm"),
	e("\"There's honest work here for anyone fool enough to want it.\"", "wry"),
	e("\"I mind my own business. It's a small business and I mind it well.\"", "wary", "wry"),
	// Added 2026-09-28.
	e("\"Sit. Eat. Whatever it is will still be out there after supper.\"", "warm"),
	e("\"The dead keep better hours than the living, and they never haggle.\"", "dead", "wry"),
	e("\"Prayers are free. Candles are two coppers. I'd buy the candle.\"", "faith", "coin"),
	e("\"I've read about things like that. The books didn't end well either.\"", "lore", "grim"),
	e("\"You'll want to speak to someone more important. Everyone does.\"", "proud", "wry"),
	e("\"Go on, then. I've been hit by better, and they paid for it after.\"", "hard"),
	e("\"Sorry — sorry, I didn't mean — is it the door? It's always the door.\"", "timid"),
	e("\"Grandmother said never answer a knock after midnight. She lived to ninety.\"", "faith", "wary"),
	e("\"Every stone in that yard has a name, and I could tell you most of them.\"", "dead", "lore"),
	e("\"I don't sell secrets. I rent them, and I want them back.\"", "coin", "wary"),
	e("\"Rules are what keep the roof on. Mind them.\"", "proud"),
	e("\"If it bleeds, I can fix it. If it doesn't, fetch the priest.\"", "hard", "faith"),
	e("\"Welcome, welcome! Mind the step. And the dog. And my husband.\"", "warm", "wry"),
	e("\"I've a long memory and a short list. You're not on it. Yet.\"", "hard", "wary"),
	e("\"The gods see everything. That's rather the problem.\"", "faith", "grim"),
	e("\"Coin first, questions after, and there won't be many questions.\"", "coin", "hard"),
];

/**
 * The thing about them the players don't know yet -- a hook for the GM, not
 * something the NPC volunteers. Added 2026-09-28. Written to hang off any
 * village without naming one, same legal rule as everything above.
 */
export const SECRETS: Entry[] = [
	e("was paid to dig the same grave twice last month, and didn't ask why", "dead", "coin"),
	e("leaves bread at a bricked-up cellar door every night", "grim", "faith"),
	e("writes every week to a sister three winters dead — and the letters are answered", "dead", "grim"),
	e("pays the watch to look the other way, and knows two others who do", "coin", "hard"),
	e("took a dead cousin's name to escape a debt, and has worn it for years", "wary", "coin"),
	e("saw a light moving in the empty manor on the hill, and told no one", "wary", "timid"),
	e("keeps a finger bone in a snuffbox and believes it keeps them safe", "dead", "faith"),
	e("owes a great deal to someone who has started sending small, polite reminders", "coin", "timid"),
	e("drove a sealed coffin out of town at night for triple wages", "dead", "coin"),
	e("knows whose child was left on the chapel step all those years ago", "lore", "warm"),
	e("keeps a trunk of forbidden books under the floorboards, and reads them", "lore", "faith"),
	e("was the last to see a missing woman alive, and lied about it", "wary", "grim"),
	e("is quietly dying, and has told no one, not even family", "grim"),
	e("reports on travellers to someone who pays well and asks strange questions", "coin", "wary"),
	e("pulled something from the river last spring; it has been warm to the touch ever since", "lore", "faith"),
	e("keeps a second family in the next town over", "wary", "warm"),
	e("poisoned someone once, long ago, and was never suspected", "hard", "grim"),
	e("is a lapsed priest who can still say the rites in a pinch", "faith", "lore"),
	e("hears scratching inside the walls at the same hour every night", "timid", "grim"),
	e("would sell out anyone in town for passage somewhere far away", "coin", "wary"),
	e("is being blackmailed over an old love letter", "timid", "wary"),
	e("stole from the collection box once, and is slowly paying it back", "faith", "coin"),
	e("sleepwalks, and wakes with mud on their feet and no memory of where", "timid", "grim"),
	e("knows an old tunnel under the market that most people have forgotten", "lore", "wary"),
	e("has sworn to kill a certain traveller if they ever pass through again", "hard"),
	e("sold a body to a university man, and has been asked for another", "dead", "coin"),
	e("writes the anonymous pamphlets that mock the magistrate", "lore", "wry"),
	e("sets a wolf-trap beside their own bed every night", "wary", "hard"),
	e("hid a wounded stranger in the loft a week ago; the stranger hasn't come down", "warm", "wary"),
	e("remembers the town before the fire, and who started it", "lore", "grim"),
	e("has been getting gifts from an admirer who never leaves footprints", "timid", "faith"),
	e("has cheated at cards for twenty years and never been caught", "coin", "wry"),
	e("buried something at a crossroads on their mother's orders and never dug it up", "faith", "dead"),
	e("is hiding a relative the law is looking for", "warm", "wary"),
	e("sees the dead, sometimes, and has learned to pretend otherwise", "dead", "faith"),
	e("is saving to buy the inn out from under its owner", "coin", "proud"),
	e("ran from a battle everyone else in the company died in", "hard", "grim"),
	e("drinks to keep from dreaming; the dreams are always of the same door", "grim"),
	e("reads every letter they carry or clean around, and no one knows they can read", "lore", "wary"),
	e("made a bargain at the standing stones as a child, and has been lucky ever since", "faith", "coin"),
	e("knows exactly which respectable family in town is rotten, and why", "lore", "proud"),
	e("is far older than they look, and never gives an age", "wary", "faith"),
];

/**
 * A rolled NPC's day job. Unlike the personality/appearance tables this one
 * carries matching data as well as prose: `hints`/`classes` are what
 * `statblockSuggest.ts` scores a vault stat block against, so the sketch can
 * point at numbers that already exist instead of inventing its own. Labels
 * lean rural-gothic to match this vault's campaign, but every word here is
 * ordinary English -- same legal rule as the rest of this file.
 *
 * Since 2026-09-28 a role also steers the rest of the roll: `tags` bias the
 * mood tables toward its trade, `standingWeights` stops a beggar coming out
 * formidable, and `flavorBias` multiplies a flavor's odds (a fortune-teller
 * is likelier Wayfarer-style). Hints for the roles added that day were checked
 * against the NPC Codex names actually in this vault.
 */
export interface Role {
	id: string;
	/** Prose, as it reads in the sketch ("Village innkeeper."). */
	label: string;
	/** Matched against a stat block's own `name:` field. */
	hints: string[];
	/** Matched against its `class:` field -- NPC-class and PC-class alike. */
	classes: string[];
	tags: Tag[];
	/** Relative odds of each STANDINGS entry, in that table's order. Missing = DEFAULT_STANDING_WEIGHTS. */
	standingWeights?: [number, number, number, number];
	/** Multipliers on NAME_FLAVORS weights, by flavor id. */
	flavorBias?: Record<string, number>;
}

/** Most people are getting by; a few are a force. */
export const DEFAULT_STANDING_WEIGHTS: [number, number, number, number] = [3, 4, 2, 1];

export const ROLES: Role[] = [
	{ id: "innkeeper", label: "village innkeeper", hints: ["innkeep", "barmaid", "barkeep", "tavern", "brewer", "cook", "server"], classes: ["commoner", "expert"], tags: ["warm", "coin"] },
	{ id: "watchman", label: "town watchman", hints: ["watch", "guard", "sentry", "warden", "constable"], classes: ["warrior", "fighter"], tags: ["hard", "wary"], standingWeights: [2, 4, 3, 1] },
	{ id: "gravedigger", label: "gravedigger", hints: ["villager", "labor", "gravedigger", "undertaker", "sexton", "digger", "mortician"], classes: ["commoner", "expert"], tags: ["dead", "grim"], standingWeights: [4, 4, 2, 1] },
	{ id: "scholar", label: "university scholar", hints: ["scholar", "sage", "professor", "librarian", "scribe", "student"], classes: ["expert", "bard", "wizard"], tags: ["lore", "proud"], standingWeights: [1, 4, 3, 2], flavorBias: { imperial: 1.5 } },
	{ id: "physician", label: "physician", hints: ["physician", "healer", "doctor", "surgeon", "apothecary", "herbalist"], classes: ["expert", "cleric", "alchemist"], tags: ["lore", "warm"], standingWeights: [1, 4, 3, 1] },
	{ id: "priest", label: "parish priest", hints: ["priest", "acolyte", "cleric", "chaplain", "friar"], classes: ["cleric", "adept"], tags: ["faith", "warm"], standingWeights: [1, 4, 3, 1] },
	{ id: "farmhand", label: "farmhand", hints: ["villager", "farmer", "herder", "laborer", "peasant", "shepherd", "miller"], classes: ["commoner"], tags: ["warm"], standingWeights: [5, 4, 1, 0] },
	{ id: "hunter", label: "hunter and trapper", hints: ["hunter", "trapper", "woodsman", "forester", "poacher", "tracker"], classes: ["ranger", "warrior"], tags: ["hard", "wary"], standingWeights: [2, 4, 3, 1] },
	{ id: "merchant", label: "traveling peddler", hints: ["merchant", "peddler", "shopkeep", "trader", "jeweler", "moneylender"], classes: ["expert", "commoner"], tags: ["coin", "wry"], standingWeights: [2, 4, 3, 1], flavorBias: { wayfarer: 1.5 } },
	{ id: "carter", label: "carter", hints: ["villager", "frontier", "guide", "carter", "boatman", "ferryman", "teamster", "driver", "porter"], classes: ["commoner", "expert"], tags: ["wry"], standingWeights: [3, 4, 2, 0] },
	{ id: "smith", label: "blacksmith", hints: ["blacksmith", "smith", "farrier", "armorer", "wright"], classes: ["expert", "fighter"], tags: ["hard", "proud"], standingWeights: [1, 4, 3, 1] },
	{ id: "official", label: "town official", hints: ["mayor", "magistrate", "official", "burgher", "clerk", "noble", "aristocrat", "councilor"], classes: ["aristocrat", "expert"], tags: ["proud", "coin"], standingWeights: [0, 3, 4, 2], flavorBias: { imperial: 2 } },
	{ id: "investigator", label: "hired investigator", hints: ["investigator", "inquisitor", "detective", "agent", "spy", "informant"], classes: ["inquisitor", "rogue"], tags: ["wary", "lore"], standingWeights: [1, 3, 4, 2] },
	{ id: "hedgewitch", label: "hedge-witch", hints: ["witch", "hexer", "seer", "fortune", "medium", "occultist"], classes: ["adept", "witch", "druid"], tags: ["faith", "lore"], standingWeights: [2, 3, 3, 2], flavorBias: { wayfarer: 1.5 } },
	{ id: "beggar", label: "beggar", hints: ["villager", "idiot", "beggar", "vagrant", "urchin", "drifter", "outcast"], classes: ["commoner", "rogue"], tags: ["grim", "timid"], standingWeights: [8, 2, 0, 0] },
	{ id: "thug", label: "street thug", hints: ["thug", "brigand", "cutpurse", "footpad", "bandit", "ruffian", "bully"], classes: ["rogue", "warrior"], tags: ["hard"] },
	{ id: "mercenary", label: "sellsword", hints: ["mercenary", "sellsword", "soldier", "bodyguard", "veteran", "brawler"], classes: ["fighter", "warrior", "barbarian"], tags: ["hard", "coin"], standingWeights: [1, 3, 4, 2], flavorBias: { northern: 2 } },
	{ id: "entertainer", label: "traveling entertainer", hints: ["minstrel", "performer", "dancer", "storyteller", "singer", "juggler"], classes: ["bard", "commoner"], tags: ["wry", "warm"], standingWeights: [2, 4, 3, 1], flavorBias: { wayfarer: 3 } },
	{ id: "fisher", label: "river fisher", hints: ["villager", "fisher", "angler", "sailor", "dockhand", "deckhand", "boat"], classes: ["commoner", "expert"], tags: ["wry"], standingWeights: [4, 4, 1, 0] },
	{ id: "servant", label: "household servant", hints: ["villager", "servant", "maid", "valet", "steward", "butler", "groom"], classes: ["commoner", "expert"], tags: ["timid", "wary"], standingWeights: [4, 4, 2, 0] },
	// Added 2026-09-11.
	{ id: "warden", label: "asylum warden", hints: ["warden", "keeper", "orderly", "turnkey"], classes: ["warrior", "fighter", "expert"], tags: ["hard", "grim"], standingWeights: [1, 4, 3, 1] },
	{ id: "anatomist", label: "university anatomist", hints: ["anatomist", "surgeon", "scholar", "student", "alchemist"], classes: ["expert", "wizard", "alchemist"], tags: ["dead", "lore"], standingWeights: [1, 3, 4, 2] },
	{ id: "taxman", label: "tax collector", hints: ["tax", "clerk", "collector", "bailiff", "lawyer"], classes: ["expert", "aristocrat"], tags: ["coin", "proud"], standingWeights: [1, 4, 3, 1] },
	{ id: "midwife", label: "village midwife", hints: ["midwife", "healer", "nurse", "herbalist", "wise"], classes: ["adept", "expert", "cleric"], tags: ["warm", "faith"], standingWeights: [2, 4, 3, 1] },
	{ id: "stablehand", label: "stablehand", hints: ["villager", "stable", "groom", "hostler", "drover", "farrier"], classes: ["commoner", "expert"], tags: ["warm"], standingWeights: [5, 4, 1, 0] },
	{ id: "executioner", label: "town executioner", hints: ["executioner", "torturer", "headsman", "dungeon"], classes: ["fighter", "warrior", "expert"], tags: ["dead", "hard"], standingWeights: [1, 3, 4, 1] },
	{ id: "chandler", label: "candlemaker", hints: ["villager", "chandler", "candle", "tallow", "artisan", "craftsman"], classes: ["commoner", "expert"], tags: ["faith"], standingWeights: [3, 4, 2, 0] },
	{ id: "bargeman", label: "river bargeman", hints: ["barge", "boat", "ferryman", "sailor", "dock"], classes: ["commoner", "expert", "warrior"], tags: ["wry"], standingWeights: [3, 4, 2, 0] },
	// Added 2026-09-28.
	{ id: "lamplighter", label: "lamplighter", hints: ["watcher", "villager", "lamp"], classes: ["commoner", "expert"], tags: ["wary", "timid"], standingWeights: [4, 4, 1, 0] },
	{ id: "ratcatcher", label: "ratcatcher", hints: ["tunnel rat", "scavenger", "villager"], classes: ["commoner", "rogue", "expert"], tags: ["grim", "wry"], standingWeights: [5, 3, 1, 0] },
	{ id: "mourner", label: "hired mourner", hints: ["mourner", "singer", "performer", "storyteller"], classes: ["commoner", "bard"], tags: ["dead", "grim"], standingWeights: [3, 4, 2, 0] },
	{ id: "coffinmaker", label: "coffin-maker", hints: ["carpenter", "craftsman", "undertaker", "artisan"], classes: ["expert", "commoner"], tags: ["dead", "grim"], standingWeights: [2, 4, 3, 0] },
	{ id: "miner", label: "miner", hints: ["miner", "tunnel", "sapper", "laborer"], classes: ["commoner", "expert", "warrior"], tags: ["hard"], standingWeights: [4, 4, 2, 0] },
	{ id: "woodcutter", label: "woodcutter", hints: ["lumber", "woodsman", "forester", "frontier", "villager"], classes: ["commoner", "warrior", "ranger"], tags: ["hard", "wary"] },
	{ id: "notary", label: "notary and letter-writer", hints: ["lawyer", "scribe", "clerk", "diplomat"], classes: ["expert", "aristocrat"], tags: ["lore", "proud"], standingWeights: [1, 4, 3, 1], flavorBias: { imperial: 1.5 } },
	{ id: "heir", label: "idle heir of an old family", hints: ["noble", "heir", "scion", "dilettante", "rake", "aristocrat"], classes: ["aristocrat"], tags: ["proud", "coin"], standingWeights: [0, 3, 4, 2], flavorBias: { imperial: 1.5 } },
	{ id: "veteran", label: "retired soldier", hints: ["soldier", "veteran", "military", "officer", "recruit", "guard"], classes: ["warrior", "fighter"], tags: ["hard", "grim"], standingWeights: [2, 3, 3, 2], flavorBias: { northern: 1.5 } },
	{ id: "smuggler", label: "river smuggler", hints: ["smuggler", "dealer", "fencer", "criminal", "sailor"], classes: ["rogue", "expert"], tags: ["coin", "wary"], standingWeights: [2, 4, 3, 1] },
	{ id: "embalmer", label: "embalmer", hints: ["embalmer", "undertaker", "mortician", "vivisectionist", "alchemist"], classes: ["expert", "alchemist", "cleric"], tags: ["dead", "lore"], standingWeights: [1, 4, 3, 1] },
	{ id: "pawnbroker", label: "pawnbroker", hints: ["pawn", "moneylender", "shopkeep", "merchant", "fencer"], classes: ["expert", "rogue"], tags: ["coin", "wary"], standingWeights: [1, 4, 3, 1] },
	{ id: "printer", label: "broadsheet printer", hints: ["printer", "chronicler", "scribe", "poet", "historian"], classes: ["expert", "bard"], tags: ["lore", "wry"], standingWeights: [2, 4, 3, 0] },
	{ id: "schoolmaster", label: "village schoolmaster", hints: ["instructor", "scholar", "sage", "tutor", "teacher"], classes: ["expert", "wizard"], tags: ["lore", "proud"], standingWeights: [2, 4, 3, 1] },
	{ id: "tanner", label: "tanner", hints: ["tanner", "journeyman", "craftsman", "artisan", "villager"], classes: ["commoner", "expert"], tags: ["wry"], standingWeights: [3, 4, 2, 0] },
	{ id: "pilgrim", label: "wandering pilgrim", hints: ["pilgrim", "wanderer", "vagabond", "road"], classes: ["commoner", "cleric", "oracle"], tags: ["faith"], standingWeights: [3, 3, 2, 1] },
	{ id: "elder", label: "village elder", hints: ["elder", "villager", "mayor", "hermit"], classes: ["commoner", "expert", "aristocrat"], tags: ["lore", "proud"], standingWeights: [1, 3, 4, 2] },
	{ id: "fortuneteller", label: "fortune-teller with a well-worn deck", hints: ["fortune", "seer", "medium", "doomsayer", "prophet"], classes: ["adept", "witch", "oracle", "bard"], tags: ["faith", "lore"], standingWeights: [2, 3, 3, 2], flavorBias: { wayfarer: 4 } },
	{ id: "drunkard", label: "tavern regular, rarely sober", hints: ["drunkard", "tavern", "villager"], classes: ["commoner"], tags: ["wry", "grim"], standingWeights: [6, 3, 1, 0] },
	{ id: "hermit", label: "hermit at the edge of the woods", hints: ["hermit", "recluse", "frontier"], classes: ["druid", "adept", "commoner", "ranger"], tags: ["wary", "lore"], standingWeights: [2, 3, 3, 2] },
	{ id: "bodysnatcher", label: "bodysnatcher", hints: ["grave", "burglar", "thief", "digger", "criminal"], classes: ["rogue", "commoner"], tags: ["dead", "coin"], standingWeights: [3, 4, 2, 1] },
	{ id: "matron", label: "orphanage matron", hints: ["healer", "elder", "acolyte", "villager"], classes: ["commoner", "expert", "cleric"], tags: ["warm", "hard"], standingWeights: [2, 4, 3, 1] },
	{ id: "bellringer", label: "bell-ringer", hints: ["sexton", "acolyte", "villager", "temple"], classes: ["commoner", "expert", "adept"], tags: ["faith", "timid"], standingWeights: [3, 4, 2, 0] },
];

/** How far above ordinary this one is -- prose, plus the CR band a stat block
 * should land in to be a plausible match for them. */
export interface Standing {
	id: string;
	/** One word, for the picker. */
	short: string;
	label: string;
	crLow: number;
	crHigh: number;
}

export const STANDINGS: Standing[] = [
	{ id: "struggling", short: "Struggling", label: "scraping by, and it shows", crLow: 0, crHigh: 1 },
	{ id: "steady", short: "Steady", label: "steady and competent at the work", crLow: 1, crHigh: 3 },
	{ id: "seasoned", short: "Seasoned", label: "seasoned, and locally well-regarded", crLow: 3, crHigh: 6 },
	{ id: "formidable", short: "Formidable", label: "formidable; a power in their small pond", crLow: 6, crHigh: 10 },
];
