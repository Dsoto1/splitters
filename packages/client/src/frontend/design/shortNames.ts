/**
 * What a character is called on their tile in Characters, on its EQUIP button (design/collection.ts) and on Match Setup's card, where the owner's pictures have a
 * short name: Balam, Juno, Cyber Lion. It is the name without its title, then its first word; where that says too little or the wrong thing, OWN has it.
 */
const OWN: Readonly<Record<string, string>> = {
  // By what they are known by: the second word, or both.
  'core.abe': 'Lincoln', 'core.franklin': 'Franklin', 'core.washington': 'Washington', 'core.roosevelt': 'Roosevelt', 'core.einstein': 'Einstein',
  'core.caesar': 'Caesar', 'core.tesla': 'Tesla', 'core.churchill': 'Churchill', 'core.patton': 'Patton', 'core.khan': 'Genghis Khan',
  'core.tatterdoll': 'Suzy', 'core.rustydoll': 'Billy', 'core.terrier': 'Harlow',
  'core.joanofarc': 'Joan of Arc', 'core.wallace': 'Wallace', 'core.nobunaga': 'Nobunaga', 'core.mozart': 'Mozart', 'core.davinci': 'da Vinci', 'core.annieoakley': 'Annie Oakley', 'core.houdini': 'Houdini', 'core.ameliaearhart': 'Amelia Earhart',
  'core.knight': 'Iron Knight', 'core.dapper': 'Dapper Dan', 'core.mei': 'Lancer Mei', 'core.grandpachains': 'Grandpa Chains', 'core.hazmat': 'Hazmat Joe',
  'core.basile': 'Chef Basile', 'core.dustycolt': 'Dusty Ranger', 'core.ansel': 'Silencio', 'core.frida': 'Freaky Frida', 'core.larry': 'Scary Larry',
  'core.undeadsoldier': 'Dog Tag Doyle', 'core.unclesam': 'Cousin Spangle', 'core.synthwaveeel': 'DJ L-Voltage', 'core.whitetiger': 'El Gato',
  'core.trex': 'Cool Hands Rex', 'core.octobuddy': 'Octo Buddy', 'core.cyberlion': 'Cyber Lion', 'core.gorillag': 'Gorilla G', 'core.coachtortoise': 'Coach Hank',
  'core.pinkalien': 'Pink Mantis', 'core.jackinthebox': 'Springjack', 'core.stranger': 'Pale Stranger',
  // By what they do, or are made of.
  'core.vanguard': 'Vanguard', 'core.orangeengineer': 'Orange Suit', 'core.pharaoh': 'Pharaoh', 'core.stealthop': 'Operative', 'core.medicautomaton': 'Field Medic',
  'core.inspector': 'Bigotes', 'core.crushinator': 'Crushinator', 'core.crtrobot': 'CRT Robot', 'core.rollerbot': 'Baseball Robot', 'core.mummybot': 'Mummy Bot',
  'core.emeraldrobot': 'Emerald Robot', 'core.azuresentinel': 'Azure Sentinel', 'core.spacemarine': 'Space Marine', 'core.imperialguard': 'Imperial Guard',
  'core.bikergirl': 'Biker Gang Girl',
};
/** Titles, before a name. */
const TITLES = /^(?:(?:The|Ser|El|King|Count|Elder|Master|Madame|Kaiser|Emir|Maestro|Coach|Old|Cap'n|\S+\.) )+/;
/** As many letters as stand on a tile in one line. */
const FITS = 14;

/** `whole`: one of a character's variants (Ninja Ziggy), an enemy's look (Zombie Trooper): all of it is what tells them apart. */
export function shortName(id: string, name: string, whole = false): string {
  if (whole || id.startsWith('npc:')) return name;
  const own = OWN[id];
  if (own) return own;
  const bare = name.replace(TITLES, '');
  // (A title and one word: together, where they fit: Elder Tomo, The Visitor.)
  if (!bare.includes(' ')) return name.length <= FITS ? name : bare;
  return bare.slice(0, bare.indexOf(' '));
}

/** A map whose name doesn't fit two lines of a small card: what it goes by there (Match Setup's line of maps on a phone or a tablet). */
export const MAP_SHORT: Readonly<Record<string, string>> = { st_johns: "St. Jasper's" };
