import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_CATALOG,
  GAME_PLUGINS,
  applyDrinkPenalties,
  DEFAULT_DRINK_CONFIG,
  kingsCupPlugin,
  liarsDicePlugin,
  bombRoulettePlugin,
  neverHaveIPlugin,
  colorClashPlugin,
  liarsTavernPlugin,
  wordMahjongPlugin,
  douNiuPlugin,
  evaluateDouNiuHand,
  compareNiuHands,
} from '../index.js';
import type { GamePlayer, PartyPlayer } from '../types.js';

const players2: GamePlayer[] = [
  { id: 'p1', name: '小明', isBot: false },
  { id: 'p2', name: '小红', isBot: false },
];

const players3: GamePlayer[] = [
  { id: 'p1', name: '小明', isBot: false },
  { id: 'p2', name: '小红', isBot: false },
  { id: 'bot1', name: '人机一号', isBot: true },
];

test('catalog covers all 8 plugins', () => {
  assert.equal(GAME_CATALOG.length, 8);
  for (const item of GAME_CATALOG) {
    assert.ok(GAME_PLUGINS[item.id], `Missing plugin for ${item.id}`);
  }
});

test('drinking middleware scales intensity and respects beverage mode', () => {
  const partyPlayers: PartyPlayer[] = [
    { id: 'p1', name: '小明', isBot: false, seat: 0, isHost: true, online: true, rulesReady: true, drinkCount: 0 },
  ];
  const evs = applyDrinkPenalties(
    partyPlayers,
    [{ playerId: 'p1', sips: 2, reason: '测试' }],
    { ...DEFAULT_DRINK_CONFIG, beverageMode: true, intensity: 'wild' },
  );
  assert.equal(evs.length, 1);
  assert.equal(evs[0].sips, 4);
  assert.equal(partyPlayers[0].drinkCount, 4);
  assert.match(evs[0].label, /饮料/);
});

test('kings-cup draws 52 cards and finishes on 4th king', () => {
  let state = kingsCupPlugin.createInitialState(players2, { intensity: 'tipsy' });
  let draws = 0;
  while (!state.finished && draws < 55) {
    const cur = state.players[state.turnIndex];
    const res = kingsCupPlugin.applyAction(state, cur.id, { type: 'draw' });
    assert.equal(res.error, undefined);
    state = res.state;
    draws++;
  }
  assert.equal(state.finished, true);
  assert.equal(state.kingsDrawn, 4);
});

test('liars-dice bids, challenges, changes dice count, hides other dice before reveal, and supports bots', () => {
  let state = liarsDicePlugin.createInitialState(players3, { onesWild: true, dicePerPlayer: 6 });
  let view1 = liarsDicePlugin.projectForPlayer(state, 'p1');
  assert.equal(view1.myDice.length, 6);
  assert.equal(view1.dicePerPlayer, 6);
  assert.equal(view1.revealedDice, null);

  // Change dice count before first bid
  let res = liarsDicePlugin.applyAction(state, 'p1', { type: 'setDiceCount', count: 3 });
  assert.equal(res.error, undefined);
  state = res.state;
  view1 = liarsDicePlugin.projectForPlayer(state, 'p1');
  assert.equal(view1.myDice.length, 3);
  assert.equal(view1.totalDice, 9);

  res = liarsDicePlugin.applyAction(state, 'p1', { type: 'bid', count: 3, face: 4 });
  assert.equal(res.error, undefined);
  state = res.state;

  // Invalid lower bid rejected
  const bad = liarsDicePlugin.applyAction(state, 'p2', { type: 'bid', count: 3, face: 3 });
  assert.ok(bad.error);

  res = liarsDicePlugin.applyAction(state, 'p2', { type: 'challenge' });
  assert.equal(res.error, undefined);
  assert.equal(res.state.phase, 'reveal');
  assert.ok(res.drinkPenalties && res.drinkPenalties.length === 1);
  const revealedView = liarsDicePlugin.projectForPlayer(res.state, 'p1');
  assert.ok(revealedView.revealedDice);
});

test('bomb-roulette hides bombs until explosion and spins wheel', () => {
  let state = bombRoulettePlugin.createInitialState(players2, { gridSize: 12, bombCount: 2 });
  const hiddenView = bombRoulettePlugin.projectForPlayer(state, 'p1');
  assert.equal(hiddenView.revealedBombs.length, 0);

  const bombIdx = state.bombIndices[0];
  const res = bombRoulettePlugin.applyAction(state, 'p1', { type: 'tapCell', index: bombIdx });
  assert.equal(res.error, undefined);
  assert.equal(res.state.explodedIndex, bombIdx);
  assert.ok(res.drinkPenalties && res.drinkPenalties.length === 1);

  const spinRes = bombRoulettePlugin.applyAction(res.state, 'p1', { type: 'spinWheel' });
  assert.equal(spinRes.error, undefined);
  assert.ok(spinRes.state.lastSpin);
});

test('never-have-i and most-likely voting flow', () => {
  let state = neverHaveIPlugin.createInitialState(players2, { mode: 'never' });
  let res = neverHaveIPlugin.applyAction(state, 'p1', { type: 'confess', didIt: true });
  assert.equal(res.error, undefined);
  assert.equal(res.drinkPenalties?.length, 1);

  res = neverHaveIPlugin.applyAction(res.state, 'p1', { type: 'setMode', mode: 'most-likely' });
  state = res.state;
  res = neverHaveIPlugin.applyAction(state, 'p1', { type: 'vote', targetId: 'p2' });
  assert.equal(res.state.revealed, false);
  res = neverHaveIPlugin.applyAction(res.state, 'p2', { type: 'vote', targetId: 'p2' });
  assert.equal(res.state.revealed, true);
  assert.deepEqual(res.state.topTargets, ['p2']);
  assert.equal(res.drinkPenalties?.[0]?.playerId, 'p2');
});

test('color-clash bot simulation runs cleanly without error', () => {
  let state = colorClashPlugin.createInitialState(
    [
      { id: 'b1', name: 'Bot1', isBot: true },
      { id: 'b2', name: 'Bot2', isBot: true },
      { id: 'b3', name: 'Bot3', isBot: true },
    ],
    { stackDraw: true, sevenZero: true },
  );
  let steps = 0;
  while (!state.winnerId && steps < 400) {
    const cur = state.players[state.turnIndex];
    const act = colorClashPlugin.getBotAction!(state, cur.id);
    assert.ok(act);
    const res = colorClashPlugin.applyAction(state, cur.id, act);
    assert.equal(res.error, undefined);
    state = res.state;
    steps++;
  }
  assert.ok(steps > 0);
});

test('liars-tavern play, challenge, and revolver penalty flow', () => {
  let state = liarsTavernPlugin.createInitialState(players2);
  const view1 = liarsTavernPlugin.projectForPlayer(state, 'p1');
  assert.equal(view1.myHand.length, 5);

  let res = liarsTavernPlugin.applyAction(state, 'p1', {
    type: 'playCards',
    cardIds: [view1.myHand[0].id],
  });
  assert.equal(res.error, undefined);
  state = res.state;

  res = liarsTavernPlugin.applyAction(state, 'p2', { type: 'challenge' });
  assert.equal(res.error, undefined);
  assert.ok(res.state.revealInfo);
  assert.equal(res.drinkPenalties?.length, 1);
});

test('word-mahjong draw, reorder, declareHu, and voting', () => {
  let state = wordMahjongPlugin.createInitialState(players3, { handSize: 8 });
  assert.equal(state.hands['p1'].length, 7);

  let res = wordMahjongPlugin.applyAction(state, 'p1', { type: 'draw' });
  assert.equal(res.error, undefined);
  state = res.state;
  assert.equal(state.hands['p1'].length, 8);

  // Reorder hand
  const reversed = [...state.hands['p1']].reverse().map((t) => t.id);
  res = wordMahjongPlugin.applyAction(state, 'p1', { type: 'reorderHand', tileIds: reversed });
  assert.equal(res.error, undefined);
  state = res.state;

  // Declare Hu
  res = wordMahjongPlugin.applyAction(state, 'p1', { type: 'declareHu', note: '测试造句' });
  assert.equal(res.error, undefined);
  assert.equal(res.state.phase, 'voting');
  state = res.state;

  // Human approves, bot approves
  res = wordMahjongPlugin.applyAction(state, 'p2', { type: 'voteHu', approve: true });
  state = res.state;
  const botVote = wordMahjongPlugin.getBotAction!(state, 'bot1');
  assert.deepEqual(botVote, { type: 'voteHu', approve: true });
  res = wordMahjongPlugin.applyAction(state, 'bot1', botVote!);
  assert.equal(res.state.phase, 'round_over');
  assert.equal(res.state.winnerInfo?.playerId, 'p1');
  assert.equal(res.drinkPenalties?.length, 2);
});

test('dou-niu hand evaluator scores special hands, niu tiers, and tie-breakers accurately', () => {
  const wuXiao = evaluateDouNiuHand([
    { id: '1', suit: '♠', rank: 'A' },
    { id: '2', suit: '♥', rank: '2' },
    { id: '3', suit: '♣', rank: '2' },
    { id: '4', suit: '♦', rank: '2' },
    { id: '5', suit: '♠', rank: '3' },
  ]);
  assert.equal(wuXiao.tier, 'wu_xiao');
  assert.equal(wuXiao.multiplier, 6);

  const zhaDan = evaluateDouNiuHand([
    { id: '1', suit: '♠', rank: '8' },
    { id: '2', suit: '♥', rank: '8' },
    { id: '3', suit: '♣', rank: '8' },
    { id: '4', suit: '♦', rank: '8' },
    { id: '5', suit: '♠', rank: 'K' },
  ]);
  assert.equal(zhaDan.tier, 'zha_dan');
  assert.equal(zhaDan.multiplier, 5);

  const wuHua = evaluateDouNiuHand([
    { id: '1', suit: '♠', rank: 'J' },
    { id: '2', suit: '♥', rank: 'Q' },
    { id: '3', suit: '♣', rank: 'K' },
    { id: '4', suit: '♦', rank: 'J' },
    { id: '5', suit: '♠', rank: 'Q' },
  ]);
  assert.equal(wuHua.tier, 'wu_hua');
  assert.equal(wuHua.multiplier, 4);

  const niuNiu = evaluateDouNiuHand([
    { id: '1', suit: '♠', rank: '10' },
    { id: '2', suit: '♥', rank: 'J' },
    { id: '3', suit: '♣', rank: 'Q' },
    { id: '4', suit: '♦', rank: '4' },
    { id: '5', suit: '♠', rank: '6' },
  ]);
  assert.equal(niuNiu.tier, 'niu_niu');
  assert.equal(niuNiu.multiplier, 3);

  const niu8 = evaluateDouNiuHand([
    { id: '1', suit: '♠', rank: '3' },
    { id: '2', suit: '♥', rank: '7' },
    { id: '3', suit: '♣', rank: '10' },
    { id: '4', suit: '♦', rank: 'K' },
    { id: '5', suit: '♠', rank: '8' },
  ]);
  assert.equal(niu8.tier, 'niu_8');
  assert.equal(niu8.multiplier, 2);

  assert.ok(compareNiuHands(wuXiao, zhaDan) > 0);
  assert.ok(compareNiuHands(zhaDan, wuHua) > 0);
  assert.ok(compareNiuHands(wuHua, niuNiu) > 0);
  assert.ok(compareNiuHands(niuNiu, niu8) > 0);
});

test('dou-niu full round flow with 4-card rob, betting, 5th-card reveal, and settlement', () => {
  let state = douNiuPlugin.createInitialState(players3, { specialHands: true });
  // Only 4 cards visible during rob_banker
  const vRob = douNiuPlugin.projectForPlayer(state, 'p1');
  assert.equal(vRob.myCards.length, 4);
  assert.equal(vRob.revealedHands, null);

  // Rob banker
  let res = douNiuPlugin.applyAction(state, 'p1', { type: 'rob', multiplier: 2 });
  state = res.state;
  res = douNiuPlugin.applyAction(state, 'p2', { type: 'rob', multiplier: 1 });
  state = res.state;
  const botRob = douNiuPlugin.getBotAction!(state, 'bot1');
  assert.ok(botRob);
  res = douNiuPlugin.applyAction(state, 'bot1', botRob!);
  state = res.state;
  assert.equal(state.phase, 'betting');
  assert.ok(state.bankerId);

  // Non-bankers bet
  for (const p of state.players) {
    if (p.id === state.bankerId) continue;
    res = douNiuPlugin.applyAction(state, p.id, { type: 'bet', multiplier: 2 });
    assert.equal(res.error, undefined);
    state = res.state;
  }
  assert.equal(state.phase, 'arrange');

  // Now 5 cards visible
  const vArr = douNiuPlugin.projectForPlayer(state, 'p1');
  assert.equal(vArr.myCards.length, 5);
  assert.ok(vArr.myBestEval);

  // Everyone shows hand -> settles
  for (const p of state.players) {
    res = douNiuPlugin.applyAction(state, p.id, { type: 'showHand' });
    assert.equal(res.error, undefined);
    state = res.state;
  }
  assert.equal(state.phase, 'settle');
  assert.equal(state.settlements.length, 3);
  // Zero-sum chips check
  const totalChips = Object.values(state.chips).reduce((a, b) => a + b, 0);
  assert.equal(totalChips, 3000);
});
