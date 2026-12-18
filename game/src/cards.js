// cards.js — the kite card pool: four suits told apart by shape and colour,
// each card with a wind cost, a power, and one readable effect line.

// Suit shapes are drawn as inline SVG in render.js; glyph is the text fallback.
export const SUITS = {
  wind:   { label: 'Wind',   glyph: '🌀', colour: '#0e9594', deep: '#075e5d', shape: 'spiral' },
  rain:   { label: 'Rain',   glyph: '💧', colour: '#2f6fd0', deep: '#1a4486', shape: 'drop' },
  sun:    { label: 'Sun',    glyph: '☀',  colour: '#e08a00', deep: '#8a5400', shape: 'sun' },
  bamboo: { label: 'Bamboo', glyph: '🎋', colour: '#3d9b35', deep: '#21611c', shape: 'leaf' },
};

// effect kinds: boost (+2 to neighbours in the lane), shield (+3 shield),
// draw (draw a card), weaken (enemy lane −2), surge (+3 while losing the lane),
// mend (restore 2 life). Combos live in state.js: suit pairs and cost sequences.
export const CARD_POOL = [
  { id: 'paper-sparrow',  name: 'Paper Sparrow',  suit: 'wind',   cost: 1, power: 2, effect: 'draw',   text: 'Draw 1 card' },
  { id: 'harbour-gull',   name: 'Harbour Gull',   suit: 'wind',   cost: 1, power: 3, effect: 'none',   text: 'Swift and steady' },
  { id: 'trade-wind',     name: 'Trade Wind',     suit: 'wind',   cost: 2, power: 3, effect: 'boost',  text: 'Neighbours +2' },
  { id: 'crosswind-fox',  name: 'Crosswind Fox',  suit: 'wind',   cost: 3, power: 4, effect: 'weaken', text: 'Enemy lane −2' },
  { id: 'monsoon-dragon', name: 'Monsoon Dragon', suit: 'wind',   cost: 5, power: 8, effect: 'boost',  text: 'Neighbours +2' },
  { id: 'drizzle-finch',  name: 'Drizzle Finch',  suit: 'rain',   cost: 1, power: 2, effect: 'shield', text: 'Gain 3 shield' },
  { id: 'squall-heron',   name: 'Squall Heron',   suit: 'rain',   cost: 2, power: 4, effect: 'none',   text: 'Dives through rain' },
  { id: 'downpour-whale', name: 'Downpour Whale', suit: 'rain',   cost: 4, power: 6, effect: 'weaken', text: 'Enemy lane −2' },
  { id: 'storm-lantern',  name: 'Rain Lantern',   suit: 'rain',   cost: 2, power: 2, effect: 'draw',   text: 'Draw 1 card' },
  { id: 'tempest-manta',  name: 'Tempest Manta',  suit: 'rain',   cost: 5, power: 9, effect: 'none',   text: 'The sky goes dark' },
  { id: 'dawn-sparrow',   name: 'Dawn Sparrow',   suit: 'sun',    cost: 1, power: 2, effect: 'mend',   text: 'Restore 2 life' },
  { id: 'golden-rooster', name: 'Golden Rooster', suit: 'sun',    cost: 2, power: 4, effect: 'surge',  text: '+3 while losing lane' },
  { id: 'solar-phoenix',  name: 'Solar Phoenix',  suit: 'sun',    cost: 4, power: 7, effect: 'mend',   text: 'Restore 2 life' },
  { id: 'noon-kite',      name: 'Noon Kite',      suit: 'sun',    cost: 3, power: 5, effect: 'none',   text: 'Blinds the rival' },
  { id: 'eclipse-owl',    name: 'Eclipse Owl',    suit: 'sun',    cost: 3, power: 3, effect: 'weaken', text: 'Enemy lane −2' },
  { id: 'bamboo-sprite',  name: 'Bamboo Sprite',  suit: 'bamboo', cost: 1, power: 3, effect: 'none',   text: 'Bends, never breaks' },
  { id: 'grove-turtle',   name: 'Grove Turtle',   suit: 'bamboo', cost: 2, power: 3, effect: 'shield', text: 'Gain 3 shield' },
  { id: 'canopy-tiger',   name: 'Canopy Tiger',   suit: 'bamboo', cost: 4, power: 7, effect: 'surge',  text: '+3 while losing lane' },
  { id: 'elder-panda',    name: 'Elder Panda',    suit: 'bamboo', cost: 3, power: 4, effect: 'boost',  text: 'Neighbours +2' },
  { id: 'jade-serpent',   name: 'Jade Serpent',   suit: 'bamboo', cost: 5, power: 8, effect: 'shield', text: 'Gain 3 shield' },
];

export function cardById(id) {
  const card = CARD_POOL.find((c) => c.id === id);
  if (!card) throw new Error(`unknown card ${id}`);
  return { ...card };
}

// A deck is the whole pool shuffled with the match's seeded random source,
// so ?seed= replays the same duel card for card.
export function buildDeck(random) {
  const deck = CARD_POOL.map((c) => ({ ...c }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
