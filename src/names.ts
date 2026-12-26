/** Every name in the game, kept in one place so it is easy to change. All are original placeholders. */
export const NAMES = {
  gameTitle: 'Coin Chase',
  town: 'Puddlebrook',
  thief: 'Nib Pocketwhistle',
  rivals: ['Tansy Quickstep', 'Orrin Mudboots', 'Juniper Hopkettle'],
  helperSpecies: 'Snibbet',
  defaultHero: 'Sunny',
  heroNameIdeas: ['Sunny', 'Pip', 'Robin', 'Biscuit', 'Clover', 'Ziggy', 'Maple', 'Juno', 'Tumble', 'Sprout', 'Comet', 'Pebble'],
  townspeople: [
    'Marnie the baker',
    'Old Fennick the clockmender',
    'Dot the gardener',
    'Bashir the ferry keeper',
    'Little Wren',
  ],
  worlds: {
    ice: 'Frostfern Heights',
    desert: 'Amberdune Flats',
    normal: 'Meadowmere',
    falling: 'Tumblesky Cliffs',
    cube: 'Blockabout',
    ladder: 'Rungtown',
    scary: 'Glimmer Hollow',
    mansion: 'Thousandstep Manor',
  },
  floorStyles: {
    clockTower: 'Clock Tower',
    attic: 'Attic',
    basement: 'Basement',
    kitchen: 'Kitchen',
    ballroom: 'Ballroom',
  },
} as const;
