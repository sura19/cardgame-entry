// render.js — draws the whole harbour table as DOM: sidebar scoreboard,
// Sari's hand and telegraphed intent, the three sky lanes, your hand,
// title and win/loss overlays. Text stays sharp at thumbnail size.
import { SUITS } from './cards.js';
import { LANE_KEYS, LANE_NAMES, MAX_LIFE, MAX_ROUNDS, laneBreakdown, laneDamage, lanePower } from './state.js';
import { isMuted } from './audio.js';

// One SVG kite per card: diamond sail in the suit colour, cross spars, a
// knotted tail, and the suit shape (spiral, drop, sun, leaf) at its heart.
export function kiteArt(card, size = 74) {
  const suit = SUITS[card.suit];
  const shapes = {
    spiral: `<path d="M50 34 a16 16 0 1 1 -16 16 a11 11 0 1 0 11 -11 a6 6 0 1 1 -6 6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
    drop: `<path d="M50 30 C58 44 66 52 66 62 a16 16 0 1 1 -32 0 C34 52 42 44 50 30 Z" fill="#fff"/>`,
    sun: `<circle cx="50" cy="52" r="13" fill="#fff"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const r = (a * Math.PI) / 180;
      return `<line x1="${50 + 17 * Math.cos(r)}" y1="${52 + 17 * Math.sin(r)}" x2="${50 + 24 * Math.cos(r)}" y2="${52 + 24 * Math.sin(r)}" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
    }).join('')}`,
    leaf: `<path d="M34 70 C34 44 50 30 70 30 C70 54 56 70 34 70 Z" fill="#fff"/><path d="M36 68 C46 56 56 46 68 34" stroke="${suit.colour}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg class="kite-art" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <polygon points="50,4 88,42 50,92 12,42" fill="${suit.colour}" stroke="${suit.deep}" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="50,4 88,42 50,42" fill="rgba(255,255,255,.28)"/>
    <line x1="12" y1="42" x2="88" y2="42" stroke="${suit.deep}" stroke-width="3"/>
    <line x1="50" y1="4" x2="50" y2="92" stroke="${suit.deep}" stroke-width="3"/>
    ${shapes[suit.shape]}
  </svg>`;
}

function cardFace(card, { compact = false, delay = 0, extraClass = '', attrs = '' } = {}) {
  const suit = SUITS[card.suit];
  return `<div class="card ${compact ? 'card-board' : 'card-hand'} ${extraClass}" ${attrs}
      style="--suit:${suit.colour};--deep:${suit.deep};animation-delay:${delay}ms"
      title="${card.name} — ${suit.label}, cost ${card.cost}, power ${card.power}. ${card.text}">
    <span class="cost-badge" title="Wind cost">${card.cost}</span>
    <span class="power-badge" title="Power">${card.power}</span>
    <div class="card-name">${card.name}</div>
    ${kiteArt(card, compact ? 52 : 66)}
    <div class="card-effect">${card.text}</div>
    <div class="card-suit">${suit.glyph} ${suit.label}</div>
  </div>`;
}

function cardBack(delay = 0) {
  return `<div class="card card-back" style="animation-delay:${delay}ms" title="One of Sari's hidden cards">
    <span class="back-diamond"></span><span class="back-word">MONSOON</span>
  </div>`;
}

function lifePips(life) {
  const filled = Math.max(0, Math.min(MAX_LIFE, life));
  return `<span class="life-bar"><span class="life-fill" style="width:${(filled / MAX_LIFE) * 100}%"></span></span>`;
}

function scoreBox(label, side, accent) {
  return `<div class="score-box ${accent}">
    <div class="score-label">${label}</div>
    <div class="score-life">${side.life}<small> life</small></div>
    ${lifePips(side.life)}
    <div class="score-sub">🛡 ${side.shield} shield · 🂠 ${side.deck.length} in deck</div>
  </div>`;
}

function laneColumn(state, lane, ui) {
  const yours = laneBreakdown(state, 'you', lane);
  const theirs = laneBreakdown(state, 'rival', lane);
  const margin = yours.total - theirs.total;
  const verdict = margin > 0 ? `YOU LEAD +${margin}` : margin < 0 ? `SARI LEADS +${-margin}` : 'TIED';
  const verdictClass = margin > 0 ? 'lead-you' : margin < 0 ? 'lead-rival' : 'lead-tied';
  const intentHere = state.intent && state.intent.lane === lane;
  const combos = [...yours.combos.map((c) => `You: ${c}`), ...theirs.combos.map((c) => `Sari: ${c}`)];
  return `<section class="lane ${ui.selectedLane === lane ? 'lane-selected' : ''} ${intentHere ? 'lane-intent' : ''}"
      data-lane="${lane}" title="Click to fly the selected card into ${LANE_NAMES[lane]}">
    <header class="lane-head"><span class="lane-key">${LANE_KEYS[lane]}</span> ${LANE_NAMES[lane]}
      ${intentHere ? '<span class="intent-flag">⚠ Sari strikes here</span>' : ''}</header>
    <div class="lane-row rival-row">${theirs.cards.map((c, i) => cardFace(c, { compact: true, delay: i * 70 })).join('')
      || '<div class="lane-empty">open sky</div>'}</div>
    <div class="lane-score ${verdictClass}"><b>${yours.total}</b><span>${verdict}</span><b>${theirs.total}</b></div>
    ${combos.length ? `<div class="lane-combos">✦ ${combos.join(' · ')}</div>` : '<div class="lane-combos lane-combos-empty">pair a suit · run 1-2-3 costs</div>'}
    <div class="lane-row your-row">${yours.cards.map((c, i) => cardFace(c, { compact: true, delay: i * 70 })).join('')
      || '<div class="lane-empty">fly a kite here</div>'}</div>
  </section>`;
}

function opponentRow(state) {
  const intentCard = state.intent
    ? state.rival.hand.find((c) => c.id === state.intent.cardId)
    : null;
  return `<div class="opponent-row">
    <div class="opponent-label">CAPTAIN SARI<br><small>monsoon rival · ${state.rival.hand.length} cards</small></div>
    <div class="opponent-hand">${state.rival.hand.map((_, i) => cardBack(i * 60)).join('')}</div>
    <div class="intent-box">
      ${intentCard ? `<div class="intent-title">👁 SARI'S NEXT KITE — counter it!</div>
        <div class="intent-body">${cardFace(intentCard, { compact: true, extraClass: 'card-intent' })}
        <div class="intent-arrow">➜ flies into<br><b>${LANE_NAMES[state.intent.lane]}</b></div></div>`
      : '<div class="intent-title">Sari is watching the wind…</div>'}
    </div>
  </div>`;
}

function handRow(state, ui) {
  const energyPips = Array.from({ length: 7 }, (_, i) =>
    `<span class="energy-pip ${i < state.you.energy ? 'pip-on' : ''}"></span>`).join('');
  return `<div class="hand-row">
    <div class="hand-label">YOUR HAND<br><small>keys 1–${state.you.hand.length} pick · Q/W/E lane · Enter fly</small>
      <div class="energy" title="Wind energy">${energyPips}<b>${state.you.energy} wind</b></div>
    </div>
    <div class="hand-cards">${state.you.hand.map((card, i) => cardFace(card, {
      delay: i * 70,
      attrs: `data-hand="${i}" role="button" tabindex="0" aria-label="Card ${i + 1}: ${card.name}"`,
      extraClass: `${ui.selected === i ? 'card-selected' : ''} ${card.cost > state.you.energy ? 'card-unaffordable' : ''}`,
    })).join('') || '<div class="lane-empty">no cards — end the turn</div>'}</div>
    <button id="end-turn" class="end-turn" ${state.phase !== 'play' ? 'disabled' : ''}>
      END TURN<small>Space · Sari flies, lanes resolve</small></button>
  </div>`;
}

function sidebar(state) {
  let youDamage = 0;
  let rivalDamage = 0;
  for (let lane = 0; lane < 3; lane++) {
    const margin = lanePower(state, 'you', lane) - lanePower(state, 'rival', lane);
    if (margin > 0) rivalDamage += laneDamage(margin); else youDamage += laneDamage(margin);
  }
  return `<aside class="sidebar">
    <div class="brand"><div class="brand-kites">🪁🪁</div><h1>MONSOON<br>KITES</h1>
      <p>duel layang-layang<br>di pelabuhan muson</p></div>
    ${scoreBox('CAPTAIN SARI', state.rival, 'score-rival')}
    ${scoreBox('YOU', state.you, 'score-you')}
    <div class="round-box">ROUND <b>${Math.min(state.round, MAX_ROUNDS)} / ${MAX_ROUNDS}</b>
      <span>cut her string: rival life to 0</span></div>
    <div class="preview-box">If the round ended now:<br>
      <b class="preview-good">Sari −${rivalDamage} life</b> · <b class="preview-bad">You −${youDamage} life</b></div>
    <div class="log-box"><div class="log-title">HARBOUR LOG</div>
      ${state.log.slice(0, 4).map((line) => `<p>${line}</p>`).join('')}</div>
    <div class="side-buttons">
      <button id="restart" title="Restart (R)">↻ Restart</button>
      <button id="mute" title="Sound on/off (M)">${isMuted() ? '🔇 Sound off' : '🔊 Sound on'}</button>
    </div>
  </aside>`;
}

function titleOverlay(state) {
  const sample = state.you.hand.slice(0, 3);
  return `<div class="overlay title-overlay">
    <div class="title-kites">${sample.map((c, i) => `<span class="title-kite" style="animation-delay:${i * 0.35}s">${kiteArt(c, 110)}</span>`).join('')}</div>
    <h1 class="game-title">MONSOON KITES</h1>
    <p class="game-subtitle">A kite-duel card game over a monsoon harbour — cut Captain Sari's string before she cuts yours.</p>
    <div class="how-to">
      <div><b>🪁 Fly kites</b><span>Pick a card (1–5 or click), fly it into one of 3 sky lanes (Q/W/E). Wind energy grows every round.</span></div>
      <div><b>👁 Read her intent</b><span>Sari's next kite is face-up with its target lane. Counter it, weaken it, or concede that lane.</span></div>
      <div><b>✦ Combine suits</b><span>Same-suit pair +2 · costs 1-2-3 sequence +4 · neighbours +2 · shield, draw, mend, surge.</span></div>
      <div><b>✂ Win the duel</b><span>Each lane's margin cuts the loser's life (half the margin, shield first); a margin of 4+ tears their weakest kite. Rival life to 0 — or lead after round 8.</span></div>
    </div>
    <div class="title-suits">${Object.values(SUITS).map((s) =>
      `<span style="--suit:${s.colour}">${s.glyph} ${s.label}</span>`).join('')}</div>
    <button id="start" class="start-button">▶ START THE DUEL</button>
    <p class="title-keys">Mouse + keyboard · Space ends turn · R restarts · M mutes · add ?seed=7 to replay a duel</p>
  </div>`;
}

function confetti() {
  const colours = ['#0e9594', '#2f6fd0', '#e08a00', '#3d9b35', '#e4572e'];
  return `<div class="confetti" aria-hidden="true">${Array.from({ length: 70 }, (_, i) =>
    `<span style="left:${(i * 37) % 100}%;background:${colours[i % colours.length]};
      animation-delay:${-((i * 53) % 2600)}ms;animation-duration:${2400 + ((i * 71) % 1400)}ms;
      transform:rotate(${(i * 47) % 360}deg)"></span>`).join('')}</div>`;
}

function endOverlay(state) {
  const won = state.winner === 'you';
  const draw = state.winner === 'draw';
  return `<div class="overlay end-overlay ${won ? 'end-win' : 'end-loss'}">
    ${won ? confetti() : ''}
    <div class="end-emoji">${won ? '🏆🪁' : draw ? '🤝🪁' : '🌧✂'}</div>
    <h1 class="end-title">${won ? 'YOU WIN!' : draw ? 'A DRAWN DUEL' : 'SARI WINS'}</h1>
    <p class="end-line">${won
      ? "Her last string snaps over the harbour — the monsoon sky is yours."
      : draw ? 'Both strings hold as the rain arrives. Fly again?'
      : 'Your kite spirals into the harbour. The wind will turn — fly again.'}</p>
    <div class="end-score"><span>YOU <b>${state.you.life}</b> life</span><span>ROUND ${Math.min(state.round, MAX_ROUNDS)}/${MAX_ROUNDS}</span><span>SARI <b>${state.rival.life}</b> life</span></div>
    <button id="again" class="start-button">↻ PLAY AGAIN (R)</button>
  </div>`;
}

// Renders the full table; main.js owns input and re-renders after each move.
export function renderGame(root, state, ui) {
  root.innerHTML = `
    <div class="harbour-sky" aria-hidden="true"><span class="sun-disc"></span>
      <span class="cloud cloud-a"></span><span class="cloud cloud-b"></span><span class="sea"></span></div>
    <div class="layout">
      ${sidebar(state)}
      <main class="table">
        ${opponentRow(state)}
        ${state.banner ? `<div class="combo-banner">✦ ${state.banner}</div>` : ''}
        <div class="lanes">${[0, 1, 2].map((lane) => laneColumn(state, lane, ui)).join('')}</div>
        ${handRow(state, ui)}
      </main>
    </div>
    ${state.phase === 'title' ? titleOverlay(state) : ''}
    ${state.phase === 'over' ? endOverlay(state) : ''}`;
}
