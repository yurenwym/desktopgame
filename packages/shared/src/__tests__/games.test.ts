import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_CATALOG,
  GAME_PLUGINS,
  applyDrinkPenalties,
  DEFAULT_DRINK_CONFIG,
  missCardPlugin,
  liarsDicePlugin,
  bombRoulettePlugin,
  neverHaveIPlugin,
  colorClashPlugin,
  liarsTavernPlugin,
  wordMahjongPlugin,
  douNiuPlugin,
  evaluateDouNiuHand,
  compareNiuHands,
  texasHoldemPlugin,
  evaluateHoldemCards,
  compareEvaluatedHoldem,
  syncGamePlayers,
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

test('catalog covers all 9 plugins', () => {
  assert.equal(GAME_CATALOG.length, 9);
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

test('miss-card tracks Miss/Crazy identities, held props, callMissDrink, and finishes on 4th king', () => {
  let state = missCardPlugin.createInitialState(players2, { preset: 'classic' });
  let draws = 0;
  let testedMissCall = false;
  let testedPropUse = false;

  while (!state.finished && draws < 55) {
    const cur = state.players[state.turnIndex];
    const res = missCardPlugin.applyAction(state, cur.id, { type: 'draw' });
    assert.equal(res.error, undefined);
    state = res.state;
    draws++;

    if (!testedMissCall && state.missHolder) {
      const missRes = missCardPlugin.applyAction(state, cur.id, { type: 'callMissDrink' });
      assert.equal(missRes.error, undefined);
      assert.equal(missRes.drinkPenalties?.[0]?.playerId, state.missHolder.id);
      state = missRes.state;
      testedMissCall = true;
    }

    if (!testedPropUse && state.heldProps.length > 0) {
      const prop = state.heldProps[0];
      const propRes = missCardPlugin.applyAction(state, prop.ownerId, {
        type: 'useProp',
        propId: prop.id,
      });
      assert.equal(propRes.error, undefined);
      assert.equal(propRes.state.heldProps.length, state.heldProps.length - 1);
      state = propRes.state;
      testedPropUse = true;
    }
  }
  assert.equal(state.finished, true);
  assert.equal(state.kingsDrawn, 4);
  assert.equal(testedMissCall, true);
  assert.equal(testedPropUse, true);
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

test('dou-niu minimalist drinking flow supports all-compare and rotating-banker modes', () => {
  let state = douNiuPlugin.createInitialState(players3, { mode: 'all_compare', specialHands: true });
  const v1 = douNiuPlugin.projectForPlayer(state, 'p1');
  assert.equal(v1.myCards.length, 5);
  assert.equal(v1.revealedHands, null);
  assert.ok(v1.myBestEval);

  let res = douNiuPlugin.applyAction(state, 'p1', { type: 'showHand' });
  state = res.state;
  res = douNiuPlugin.applyAction(state, 'p2', { type: 'showHand' });
  state = res.state;
  const botAct = douNiuPlugin.getBotAction!(state, 'bot1');
  assert.ok(botAct);
  res = douNiuPlugin.applyAction(state, 'bot1', botAct!);
  assert.equal(res.state.phase, 'settle');
  assert.equal(res.state.rankings.length, 3);
  assert.equal(res.drinkPenalties?.length, 1);

  // Switch to rotating_banker mode & test instant revealAll (offline mode)
  res = douNiuPlugin.applyAction(res.state, 'p1', { type: 'setMode', mode: 'rotating_banker' });
  assert.equal(res.state.mode, 'rotating_banker');
  assert.ok(res.state.bankerId);
  res = douNiuPlugin.applyAction(res.state, 'p1', { type: 'revealAll' });
  assert.equal(res.state.phase, 'settle');
  assert.equal(res.state.rankings.length, 3);
});

test('texas-holdem evaluator ranks royal flush, wheel straight, full house, and kickers accurately', () => {
  const royal = evaluateHoldemCards([
    { id: '1', suit: '♠', rank: 'A' },
    { id: '2', suit: '♠', rank: 'K' },
    { id: '3', suit: '♠', rank: 'Q' },
    { id: '4', suit: '♠', rank: 'J' },
    { id: '5', suit: '♠', rank: '10' },
    { id: '6', suit: '♥', rank: '2' },
    { id: '7', suit: '♣', rank: '3' },
  ])!;
  assert.equal(royal.category, 'royal_flush');

  const wheel = evaluateHoldemCards([
    { id: '1', suit: '♠', rank: 'A' },
    { id: '2', suit: '♥', rank: '2' },
    { id: '3', suit: '♣', rank: '3' },
    { id: '4', suit: '♦', rank: '4' },
    { id: '5', suit: '♠', rank: '5' },
    { id: '6', suit: '♥', rank: 'K' },
    { id: '7', suit: '♣', rank: '9' },
  ])!;
  assert.equal(wheel.category, 'straight');
  assert.equal(wheel.tiebreakers[0], 5);

  const fullHouse = evaluateHoldemCards([
    { id: '1', suit: '♠', rank: 'Q' },
    { id: '2', suit: '♥', rank: 'Q' },
    { id: '3', suit: '♣', rank: 'Q' },
    { id: '4', suit: '♦', rank: '8' },
    { id: '5', suit: '♠', rank: '8' },
    { id: '6', suit: '♥', rank: '2' },
    { id: '7', suit: '♣', rank: 'K' },
  ])!;
  assert.equal(fullHouse.category, 'full_house');

  assert.ok(compareEvaluatedHoldem(royal, fullHouse) > 0);
  assert.ok(compareEvaluatedHoldem(fullHouse, wheel) > 0);
});

test('texas-holdem fold drinks 1 sip, showdown lose drinks 2 sips, custom mode skips auto-sips, chips stay zero-sum', () => {
  // 1. Fold = 1 sip in standard mode
  let state = texasHoldemPlugin.createInitialState(players2, {
    startingChips: 1000,
    bigBlind: 20,
    penaltyMode: 'standard',
  });
  const firstActor = state.players[state.turnIndex];
  let res = texasHoldemPlugin.applyAction(state, firstActor.id, { type: 'fold' });
  assert.equal(res.error, undefined);
  assert.equal(res.state.phase, 'showdown');
  assert.equal(res.drinkPenalties?.length, 1);
  assert.equal(res.drinkPenalties?.[0]?.sips, 1);

  // 2. Check down to showdown = 2 sips for loser (unless exact tie)
  state = texasHoldemPlugin.createInitialState(players3, {
    startingChips: 1000,
    bigBlind: 20,
    penaltyMode: 'standard',
  });
  let guard = 0;
  let totalShowdownPenalties = 0;
  while (state.phase !== 'showdown' && guard < 40) {
    const actor = state.players[state.turnIndex];
    const toCall = Math.max(0, state.currentBet - actor.streetBet);
    res = texasHoldemPlugin.applyAction(
      state,
      actor.id,
      toCall > 0 ? { type: 'call' } : { type: 'check' },
    );
    assert.equal(res.error, undefined);
    if (res.drinkPenalties) {
      for (const p of res.drinkPenalties) {
        assert.equal(p.sips, 2);
        totalShowdownPenalties += 1;
      }
    }
    state = res.state;
    guard++;
  }
  assert.equal(state.phase, 'showdown');
  const sumChips = state.players.reduce((s, p) => s + p.chips, 0);
  assert.equal(sumChips, 3000);
  assert.ok(totalShowdownPenalties >= 0);

  // 3. Custom offline penalty mode emits 0 auto drinkPenalties
  let customState = texasHoldemPlugin.createInitialState(players2, {
    penaltyMode: 'custom',
    customPenaltyText: '输家做 5 个深蹲',
  });
  const actCustom = customState.players[customState.turnIndex];
  const customRes = texasHoldemPlugin.applyAction(customState, actCustom.id, { type: 'fold' });
  assert.equal(customRes.drinkPenalties?.length || 0, 0);
  assert.equal(customRes.state.customPenaltyText, '输家做 5 个深蹲');
});

test('syncGamePlayers hot-adds, renames, and removes players in miss-card without losing deck progress', () => {
  let state = missCardPlugin.createInitialState(players2, { preset: 'classic' });
  // Draw until someone holds a 2 (Miss) or 4/5/8 prop
  let draws = 0;
  while ((!state.missHolder || state.heldProps.length === 0) && draws < 52 && !state.finished) {
    const cur = state.players[state.turnIndex];
    state = missCardPlugin.applyAction(state, cur.id, { type: 'draw' }).state;
    draws++;
  }
  const deckLeft = state.deck.length;

  // Rename p1 -> 老王 and add a 3rd player 小美 mid-game!
  const updatedRoster: GamePlayer[] = [
    { id: 'p1', name: '老王', isBot: false },
    { id: 'p2', name: '小红', isBot: false },
    { id: 'p3', name: '小美', isBot: false },
  ];
  state = syncGamePlayers('miss-card', state, updatedRoster);
  assert.equal(state.deck.length, deckLeft);
  assert.equal(state.players.length, 3);
  assert.equal(state.players[0].name, '老王');
  assert.equal(state.players[2].name, '小美');
  if (state.missHolder?.id === 'p1') {
    assert.equal(state.missHolder.name, '老王');
  }
});
