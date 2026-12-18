// ai.js — Captain Sari, the rival kite-flyer. She telegraphs her next card
// face-up (the intent the player can counter), then plays it plus any extra
// cards her wind allows, choosing lanes by the damage they would deal.
import { LANE_CAPACITY, lanePower, playCard } from './state.js';

// Scores a hypothetical play: lane margin after the card lands, weighted
// toward flipping a lane she is losing and finishing a lane she leads.
function scorePlay(state, handIndex, lane) {
  const card = state.rival.hand[handIndex];
  if (!card || card.cost > state.rival.energy) return -Infinity;
  if (state.rival.lanes[lane].length >= LANE_CAPACITY) return -Infinity;
  const before = lanePower(state, 'rival', lane) - lanePower(state, 'you', lane);
  state.rival.lanes[lane].push(card);
  const after = lanePower(state, 'rival', lane) - lanePower(state, 'you', lane);
  state.rival.lanes[lane].pop();
  let score = after * 2 + (after - before);
  if (before < 0 && after >= 0) score += 6; // flipping a lost lane
  if (before >= 0 && after > before) score += 2; // pressing a lead
  if (card.effect === 'weaken' && state.you.lanes[lane].length) score += 2;
  if (card.effect === 'shield' && state.rival.life <= 8) score += 3;
  if (card.effect === 'mend' && state.rival.life <= 10) score += 3;
  if (card.effect === 'draw') score += 1;
  score -= card.cost * 0.4; // prefer keeping wind for a second kite
  return score;
}

export function bestRivalPlay(state) {
  let best = null;
  state.rival.hand.forEach((card, handIndex) => {
    for (let lane = 0; lane < 3; lane++) {
      const score = scorePlay(state, handIndex, lane);
      if (score > -Infinity && (!best || score > best.score)) {
        best = { handIndex, lane, score, card };
      }
    }
  });
  return best;
}

// The intent shown during the player's turn: her best card right now and the
// lane she means to fly it into. Reading it and countering it is the game.
export function declareIntent(state) {
  const best = bestRivalPlay(state);
  state.intent = best ? { cardId: best.card.id, lane: best.lane } : null;
  return state.intent;
}

// Her turn: the telegraphed card first (if still legal), then greedy extras
// while she has wind and a play that improves a lane.
export function rivalTakeTurn(state) {
  const played = [];
  if (state.intent) {
    const index = state.rival.hand.findIndex((c) => c.id === state.intent.cardId);
    if (index >= 0) {
      const card = playCard(state, 'rival', index, state.intent.lane);
      if (card) played.push(card);
    }
  }
  for (let guard = 0; guard < 4; guard++) {
    const best = bestRivalPlay(state);
    if (!best || best.score < 1) break;
    const card = playCard(state, 'rival', best.handIndex, best.lane);
    if (!card) break;
    played.push(card);
  }
  state.intent = null;
  return played;
}
