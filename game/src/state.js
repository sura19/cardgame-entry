// state.js — match state and the rules of the duel: three sky lanes, wind
// energy each round, combos, lane resolution and the win/loss check.
import { buildDeck } from './cards.js';

export const LANE_NAMES = ['Harbour Breeze', 'Trade Wind', 'Storm Sky'];
export const LANE_KEYS = ['Q', 'W', 'E'];
export const MAX_LIFE = 20;
export const MAX_ROUNDS = 8;
export const LANE_CAPACITY = 3;
export const HAND_LIMIT = 7;

// Small seeded random source (mulberry32): same seed, same duel, every time.
export function seededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function freshSide(name, deck) {
  return { name, life: MAX_LIFE, shield: 0, energy: 3, hand: [], deck, lanes: [[], [], []] };
}

export function createMatch(seed) {
  const random = seededRandom(seed);
  const state = {
    seed,
    round: 1,
    phase: 'title', // title -> play -> over
    winner: null,
    you: freshSide('You', buildDeck(random)),
    rival: freshSide('Captain Sari', buildDeck(random)),
    weaken: { you: [0, 0, 0], rival: [0, 0, 0] }, // lane power penalties
    intent: null, // rival's next card + lane, shown face-up to the player
    log: ['The monsoon rises over the harbour. First to 0 life loses.'],
    banner: '',
  };
  drawCards(state, 'you', 5);
  drawCards(state, 'rival', 5);
  return state;
}

export function drawCards(state, side, count) {
  const s = state[side];
  for (let i = 0; i < count && s.deck.length && s.hand.length < HAND_LIMIT; i++) {
    s.hand.push(s.deck.pop());
  }
}

export function energyForRound(round) {
  return Math.min(2 + round, 7);
}

// Power of one lane for one side, with every bonus itemised so the table can
// show *why* a lane is winning: base, neighbour boosts, suit pair, the
// 1-2-3 cost sequence, surge while behind, minus weaken penalties.
export function laneBreakdown(state, side, lane) {
  const cards = state[side].lanes[lane];
  const foe = side === 'you' ? 'rival' : 'you';
  const base = cards.reduce((sum, c) => sum + c.power, 0);
  let boost = 0;
  cards.forEach((card, i) => {
    if (card.effect !== 'boost') return;
    if (cards[i - 1]) boost += 2;
    if (cards[i + 1]) boost += 2;
  });
  const suitCounts = {};
  for (const c of cards) suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  const pairBonus = Object.values(suitCounts).some((n) => n >= 2) ? 2 : 0;
  const costs = [...new Set(cards.map((c) => c.cost))].sort((a, b) => a - b);
  const sequence = costs.length >= 3 && costs.some((c, i) => costs[i + 1] === c + 1 && costs[i + 2] === c + 2);
  const sequenceBonus = sequence ? 4 : 0;
  const penalty = state.weaken[side][lane];
  const subtotal = Math.max(0, base + boost + pairBonus + sequenceBonus - penalty);
  const foeSubtotal = laneSubtotal(state, foe, lane);
  const surgeCards = cards.filter((c) => c.effect === 'surge').length;
  const surge = subtotal < foeSubtotal ? surgeCards * 3 : 0;
  return {
    cards, base, boost, pairBonus, sequenceBonus, penalty, surge,
    total: subtotal + surge,
    combos: [
      ...(pairBonus ? ['Suit Pair +2'] : []),
      ...(sequenceBonus ? ['Tailwind Sequence +4'] : []),
      ...(surge ? ['Surge +3'] : []),
    ],
  };
}

// Subtotal without surge, so the two sides never chase each other in a loop.
function laneSubtotal(state, side, lane) {
  const cards = state[side].lanes[lane];
  const base = cards.reduce((sum, c) => sum + c.power, 0);
  let boost = 0;
  cards.forEach((card, i) => {
    if (card.effect !== 'boost') return;
    if (cards[i - 1]) boost += 2;
    if (cards[i + 1]) boost += 2;
  });
  const suitCounts = {};
  for (const c of cards) suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  const pairBonus = Object.values(suitCounts).some((n) => n >= 2) ? 2 : 0;
  const costs = [...new Set(cards.map((c) => c.cost))].sort((a, b) => a - b);
  const sequenceBonus = costs.length >= 3 && costs.some((c, i) => costs[i + 1] === c + 1 && costs[i + 2] === c + 2) ? 4 : 0;
  return Math.max(0, base + boost + pairBonus + sequenceBonus - state.weaken[side][lane]);
}

export function lanePower(state, side, lane) {
  return laneBreakdown(state, side, lane).total;
}

export function canPlay(state, side, handIndex, lane) {
  const s = state[side];
  const card = s.hand[handIndex];
  return Boolean(card) && state.phase === 'play'
    && card.cost <= s.energy && s.lanes[lane].length < LANE_CAPACITY;
}

// Plays a card from hand into a lane and fires its effect. Returns the card,
// or null when the play is not legal (cost, full lane, game over).
export function playCard(state, side, handIndex, lane) {
  if (!canPlay(state, side, handIndex, lane)) return null;
  const s = state[side];
  const foe = side === 'you' ? 'rival' : 'you';
  const [card] = s.hand.splice(handIndex, 1);
  s.energy -= card.cost;
  s.lanes[lane].push(card);
  if (card.effect === 'shield') s.shield += 3;
  if (card.effect === 'draw') drawCards(state, side, 1);
  if (card.effect === 'mend') s.life = Math.min(MAX_LIFE, s.life + 2);
  if (card.effect === 'weaken') state.weaken[foe][lane] += 2;
  const who = side === 'you' ? 'You fly' : 'Sari flies';
  state.log.unshift(`${who} ${card.name} into ${LANE_NAMES[lane]} (${card.power} power).`);
  const combos = laneBreakdown(state, side, lane).combos;
  state.banner = combos.length ? `${combos.join(' · ')} — ${LANE_NAMES[lane]}!` : '';
  return card;
}

function dealDamage(state, side, amount) {
  const s = state[side];
  const absorbed = Math.min(s.shield, amount);
  s.shield -= absorbed;
  s.life -= amount - absorbed;
  return absorbed;
}

// Damage a lane margin deals: half the margin, rounded up, so one big lane
// hurts without ending the duel in a single round.
export function laneDamage(margin) {
  return Math.ceil(Math.abs(margin) / 2);
}

// End of round: each lane's margin cuts the loser's string — damage to life
// (shield first), and a margin of 4+ also tears their weakest kite away.
export function resolveRound(state) {
  const events = [];
  for (let lane = 0; lane < 3; lane++) {
    const yours = lanePower(state, 'you', lane);
    const theirs = lanePower(state, 'rival', lane);
    if (yours === theirs) {
      events.push(`${LANE_NAMES[lane]} is tied ${yours}–${theirs}.`);
      continue;
    }
    const loser = yours > theirs ? 'rival' : 'you';
    const margin = Math.abs(yours - theirs);
    const damage = laneDamage(margin);
    const absorbed = dealDamage(state, loser, damage);
    const laneCards = state[loser].lanes[lane];
    let torn = '';
    if (margin >= 4 && laneCards.length) {
      let weakest = 0;
      laneCards.forEach((c, i) => { if (c.power < laneCards[weakest].power) weakest = i; });
      torn = ` ${laneCards.splice(weakest, 1)[0].name} is torn away.`;
    }
    const who = loser === 'you' ? 'Your string is cut' : "Sari's string is cut";
    events.push(`${LANE_NAMES[lane]} ${yours}–${theirs}: ${who}, −${damage} life${absorbed ? ` (${absorbed} shielded)` : ''}.${torn}`);
  }
  state.log = [...events.reverse(), ...state.log].slice(0, 6);
  return events;
}

export function checkGameOver(state) {
  if (state.you.life <= 0 || state.rival.life <= 0 || state.round > MAX_ROUNDS) {
    state.phase = 'over';
    state.winner = state.you.life === state.rival.life ? 'draw'
      : state.you.life > state.rival.life ? 'you' : 'rival';
    return true;
  }
  return false;
}

// Starts the next round: energy refills bigger, both draw, weaken fades.
export function startNextRound(state) {
  state.round += 1;
  state.weaken = { you: [0, 0, 0], rival: [0, 0, 0] };
  for (const side of ['you', 'rival']) {
    state[side].energy = energyForRound(state.round);
    drawCards(state, side, 1);
  }
  state.banner = '';
}
