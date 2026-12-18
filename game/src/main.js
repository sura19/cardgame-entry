// main.js — boot, mouse/keyboard input, turn flow, and the deterministic
// ?shot= scenes the screenshots are taken from (?seed= replays a duel).
import { cardById } from './cards.js';
import {
  checkGameOver, createMatch, energyForRound, playCard, resolveRound, startNextRound,
} from './state.js';
import { declareIntent, rivalTakeTurn } from './ai.js';
import { renderGame } from './render.js';
import {
  playCardSound, playCutSound, playLossSound, playSelectSound, playWinSound, toggleMute,
} from './audio.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
let currentSeed = Number(params.get('seed')) || 7;
let state = createMatch(currentSeed);
const ui = { selected: -1, selectedLane: 1, busy: false };

function draw() {
  renderGame(root, state, ui);
}

function beginDuel() {
  state.phase = 'play';
  state.you.energy = energyForRound(state.round);
  state.rival.energy = energyForRound(state.round);
  declareIntent(state);
  ui.selected = -1;
  draw();
}

function restartDuel() {
  currentSeed += 1;
  state = createMatch(currentSeed);
  ui.busy = false;
  beginDuel();
}

function flySelectedInto(lane) {
  if (state.phase !== 'play' || ui.busy || ui.selected < 0) return;
  const card = playCard(state, 'you', ui.selected, lane);
  if (!card) {
    state.log.unshift('That kite cannot fly there — check wind cost and lane space (max 3).');
    draw();
    return;
  }
  playCardSound(card.cost);
  ui.selected = -1;
  ui.selectedLane = lane;
  draw();
}

function endTurn() {
  if (state.phase !== 'play' || ui.busy) return;
  ui.busy = true;
  ui.selected = -1;
  const played = rivalTakeTurn(state);
  played.forEach((card, i) => setTimeout(() => playCardSound(card.cost), i * 180));
  state.banner = played.length ? `Sari flies ${played.map((c) => c.name).join(' + ')}!` : 'Sari holds her kites.';
  draw();
  setTimeout(() => {
    resolveRound(state);
    playCutSound();
    if (checkGameOver(state)) {
      state.banner = '';
      if (state.winner === 'you') playWinSound();
      if (state.winner === 'rival') playLossSound();
    } else {
      startNextRound(state);
      declareIntent(state);
      state.log.unshift(`Round ${state.round}: wind rises to ${state.you.energy}. Sari telegraphs her next kite.`);
    }
    ui.busy = false;
    draw();
  }, 850);
}

root.addEventListener('click', (event) => {
  const handCard = event.target.closest('[data-hand]');
  const lane = event.target.closest('[data-lane]');
  if (event.target.closest('#start')) { playSelectSound(); beginDuel(); return; }
  if (event.target.closest('#again') || event.target.closest('#restart')) { restartDuel(); return; }
  if (event.target.closest('#mute')) { toggleMute(); draw(); return; }
  if (event.target.closest('#end-turn')) { endTurn(); return; }
  if (handCard) {
    ui.selected = Number(handCard.dataset.hand);
    playSelectSound();
    draw();
    return;
  }
  if (lane) {
    ui.selectedLane = Number(lane.dataset.lane);
    if (ui.selected >= 0) flySelectedInto(ui.selectedLane); else draw();
  }
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { toggleMute(); draw(); return; }
  if (key === 'r' && state.phase !== 'title') { restartDuel(); return; }
  if (state.phase === 'title' && (key === 'enter' || key === ' ')) { beginDuel(); return; }
  if (state.phase !== 'play') return;
  if (key >= '1' && key <= '9') {
    const index = Number(key) - 1;
    if (index < state.you.hand.length) { ui.selected = index; playSelectSound(); draw(); }
  } else if (key === 'q' || key === 'w' || key === 'e') {
    ui.selectedLane = { q: 0, w: 1, e: 2 }[key];
    draw();
  } else if (key === 'arrowleft' || key === 'arrowright') {
    ui.selectedLane = (ui.selectedLane + (key === 'arrowright' ? 1 : 2)) % 3;
    draw();
  } else if (key === 'enter') {
    flySelectedInto(ui.selectedLane);
  } else if (key === ' ') {
    event.preventDefault();
    endTurn();
  }
});

// --- Screenshot scenes: real game states, arranged deterministically. ---
function setSide(side, { life, shield, energy, hand, lanes, deckCount }) {
  const s = state[side];
  s.life = life; s.shield = shield; s.energy = energy;
  s.hand = hand.map(cardById);
  s.lanes = lanes.map((lane) => lane.map(cardById));
  s.deck = s.deck.slice(0, deckCount);
}

function coverScene() {
  state.phase = 'play';
  state.round = 4;
  setSide('you', {
    life: 16, shield: 3, energy: 3, deckCount: 9,
    hand: ['crosswind-fox', 'solar-phoenix', 'jade-serpent', 'paper-sparrow', 'eclipse-owl'],
    lanes: [
      ['trade-wind', 'harbour-gull', 'bamboo-sprite'],
      ['dawn-sparrow', 'golden-rooster', 'noon-kite'],
      ['grove-turtle', 'elder-panda'],
    ],
  });
  setSide('rival', {
    life: 13, shield: 0, energy: 6, deckCount: 8,
    hand: ['monsoon-dragon', 'storm-lantern', 'bamboo-sprite', 'dawn-sparrow'],
    lanes: [
      ['squall-heron', 'drizzle-finch'],
      ['downpour-whale', 'canopy-tiger'],
      ['tempest-manta'],
    ],
  });
  state.weaken.you[1] = 2;
  state.intent = { cardId: 'monsoon-dragon', lane: 2 };
  state.banner = 'Tailwind Sequence +4 · Suit Pair +2 — Trade Wind!';
  state.log = [
    '👁 Sari telegraphs Monsoon Dragon into Storm Sky — counter it!',
    'Trade Wind lane: your 1-2-3 sequence sings (+4).',
    'Round 3: Harbour Breeze cut Sari for 4; Squall Heron torn.',
    'Crosswind Fox in hand can weaken Storm Sky by 2.',
  ];
  ui.selected = 0;
  ui.selectedLane = 2;
}

function endScene(won) {
  coverScene();
  state.phase = 'over';
  state.round = 6;
  state.winner = won ? 'you' : 'rival';
  state.you.life = won ? 11 : 0;
  state.rival.life = won ? 0 : 9;
  state.banner = '';
  ui.selected = -1;
}

const shot = params.get('shot');
if (shot === 'cover') coverScene();
else if (shot === 'win') endScene(true);
else if (shot === 'loss') endScene(false);
else if (shot === 'title') state.phase = 'title';

draw();

// Exposed for play-testing in the browser console; not used by the game.
window.MONSOON_KITES = { get state() { return state; }, endTurn, restartDuel, beginDuel };
