import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Printer, Volume2, Sparkles, RefreshCw, Shield, Gift, Trophy, Rocket, Users, Bot, Play } from 'lucide-react'
import {
  LUDO_PLAYERS,
  OUTER_RING,
  SAFE_RING_INDICES,
  LUCKY_EVENTS,
  getRingTileType,
  getPieceCoord,
  getRingIndexFromProgress,
  generateAdventureQuestion
} from '../utils/ludoEngine'
import { playCuteEffect } from '../utils/wordVisuals'
import LudoPrintable from './LudoPrintable'

const DICE_PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

function DiceFace({ value }) {
  const active = new Set(DICE_PIPS[value] || [4]);
  return (
    <div className="ludo-pip-grid">
      {Array.from({ length: 9 }).map((_, idx) => (
        <span key={idx} className={active.has(idx) ? 'ludo-pip on' : 'ludo-pip'} />
      ))}
    </div>
  );
}

export default function LudoGame({ units = [], playAudio, onAwardStars, onAddStudyRecord }) {
  const [showPrintView, setShowPrintView] = useState(false);

  // Setup config
  const [playerMode, setPlayerMode] = useState('solo_2'); // 'solo_2' | 'solo_4' | 'family_2' | 'family_4'
  const [planesCount, setPlanesCount] = useState(1); // 1 (quick 5m) | 2 (classic 10m)
  const [subjectMode, setSubjectMode] = useState('mixed'); // 'mixed' | 'english' | 'math'

  // Live match state
  const [players, setPlayers] = useState(null);
  const [turnIdx, setTurnIdx] = useState(0);
  const [phase, setPhase] = useState('setup'); // 'setup' | 'idle' | 'rolling' | 'choosing_plane' | 'moving' | 'modal_challenge' | 'modal_shield' | 'modal_lucky' | 'won'
  const [diceValue, setDiceValue] = useState(6);
  const [movablePlanes, setMovablePlanes] = useState([]);
  const [bannerLog, setBannerLog] = useState('选择你喜欢的对战模式，点击「出发起飞」开始英数大冒险吧！');
  const [sessionStars, setSessionStars] = useState(0);
  const [modalData, setModalData] = useState(null);
  const [winner, setWinner] = useState(null);

  const timersRef = useRef([]);
  const isUnmountedRef = useRef(false);

  const clearAllTimers = () => {
    timersRef.current.forEach(t => clearTimeout(t));
    timersRef.current = [];
  };

  const addSafeTimeout = (fn, ms) => {
    const id = setTimeout(() => {
      if (!isUnmountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      clearAllTimers();
    };
  }, []);

  // Build lookup tables for 9x9 board rendering
  const ringByCoord = useMemo(() => {
    const map = {};
    OUTER_RING.forEach(([r, c], idx) => {
      map[`${r},${c}`] = idx;
    });
    return map;
  }, []);

  const homeLaneByCoord = useMemo(() => {
    const map = {};
    LUDO_PLAYERS.forEach(p => {
      p.homeLane.forEach(([r, c], stepIdx) => {
        map[`${r},${c}`] = { player: p, step: stepIdx + 1 };
      });
    });
    return map;
  }, []);

  const hangarByCoord = useMemo(() => {
    const map = {};
    LUDO_PLAYERS.forEach(p => {
      p.hangarSlots.forEach(([r, c], slotIdx) => {
        map[`${r},${c}`] = { player: p, slotIdx };
      });
    });
    return map;
  }, []);

  const startNewGame = () => {
    clearAllTimers();
    let rosterIndices = [0, 2]; // Diagonal corners for 2-player balance
    let aiFlags = [false, true];

    if (playerMode === 'solo_4') {
      rosterIndices = [0, 1, 2, 3];
      aiFlags = [false, true, true, true];
    } else if (playerMode === 'family_2') {
      rosterIndices = [0, 2];
      aiFlags = [false, false];
    } else if (playerMode === 'family_4') {
      rosterIndices = [0, 1, 2, 3];
      aiFlags = [false, false, false, false];
    }

    const initialPlanes = planesCount === 1 ? [0] : [0, -1];
    const initPlayers = rosterIndices.map((rIdx, i) => ({
      ...LUDO_PLAYERS[rIdx],
      rosterPos: i,
      isAI: aiFlags[i],
      displayName: aiFlags[i] ? `${LUDO_PLAYERS[rIdx].name}(AI)` : LUDO_PLAYERS[rIdx].name,
      planes: [...initialPlanes]
    }));

    playCuteEffect('match');
    setPlayers(initPlayers);
    setTurnIdx(0);
    setDiceValue(6);
    setMovablePlanes([]);
    setModalData(null);
    setWinner(null);
    setSessionStars(0);
    setPhase('idle');
    setBannerLog(`🚀 出发！轮到 ${initPlayers[0].emoji} ${initPlayers[0].displayName} 掷骰子啦！`);
  };

  const awardLocalStars = (count) => {
    if (count <= 0) return;
    setSessionStars(s => s + count);
    if (onAwardStars) onAwardStars(count);
  };

  const advanceTurn = (currPlayers, currTurnIdx, extraTurn, customMsg) => {
    const nextIdx = extraTurn ? currTurnIdx : (currTurnIdx + 1) % currPlayers.length;
    const nextPlayer = currPlayers[nextIdx];
    setTurnIdx(nextIdx);
    setPhase('idle');
    setMovablePlanes([]);
    setBannerLog(
      customMsg ||
      (extraTurn
        ? `🎲 幸运连投！${nextPlayer.emoji} ${nextPlayer.displayName} 再掷一次骰子！`
        : `轮到 ${nextPlayer.emoji} ${nextPlayer.displayName} 掷骰子！`)
    );
  };

  const handleVictory = (winningPlayer) => {
    clearAllTimers();
    playCuteEffect('win');
    setWinner(winningPlayer);
    setPhase('won');
    const bonus = winningPlayer.isAI ? 2 : 5;
    awardLocalStars(bonus);
    setBannerLog(`🏆 恭喜 ${winningPlayer.emoji} ${winningPlayer.displayName} 率先抵达星光城堡获胜！奖励 +${bonus}⭐！`);

    if (onAddStudyRecord) {
      onAddStudyRecord({
        date: new Date().toISOString().split('T')[0],
        grade: '2a',
        unitTitle: '✈️ 星光飞行棋大冒险',
        mode: subjectMode === 'mixed' ? '英数飞行棋' : subjectMode === 'english' ? '英语飞行棋' : '数学飞行棋',
        score: winningPlayer.isAI ? 85 : 100,
        correctCount: winningPlayer.isAI ? 4 : 5,
        totalCount: 5
      });
    }
  };

  const getMovablePlanesList = (player, roll) => {
    const list = [];
    player.planes.forEach((prog, idx) => {
      if (prog === -1 && roll >= 5) {
        list.push(idx);
      } else if (prog >= 0 && prog < 32) {
        list.push(idx);
      }
    });
    return list;
  };

  // Post-landing event handler
  const resolveLanding = (currPlayers, pIdx, planeIdx, roll, allowTileTrigger) => {
    const actor = currPlayers[pIdx];
    const finalProg = actor.planes[planeIdx];

    // 1. Victory check
    if (actor.planes.every(p => p >= 32)) {
      handleVictory(actor);
      return;
    }

    const gotCastle = finalProg >= 32;
    const extraTurnFromSix = roll === 6;

    // Reached castle with one plane (when planesCount === 2), give celebratory feedback & continue
    if (gotCastle) {
      playCuteEffect('match');
      if (!actor.isAI) awardLocalStars(2);
      advanceTurn(
        currPlayers,
        pIdx,
        extraTurnFromSix,
        `👑 ${actor.emoji} ${actor.displayName} 1 架飞机成功降落星光城堡！（+2⭐）${extraTurnFromSix ? ' 掷出6再投一次！' : ''}`
      );
      return;
    }

    const ringIdx = getRingIndexFromProgress(actor.idx, finalProg);

    // 2. Collision check on shared outer ring (only outside SAFE_RING_INDICES)
    if (ringIdx !== null && !SAFE_RING_INDICES.has(ringIdx)) {
      let hitTarget = null;
      for (let opIdx = 0; opIdx < currPlayers.length; opIdx++) {
        if (opIdx === pIdx) continue;
        const op = currPlayers[opIdx];
        for (let opPlane = 0; opPlane < op.planes.length; opPlane++) {
          const opRing = getRingIndexFromProgress(op.idx, op.planes[opPlane]);
          if (opRing === ringIdx) {
            hitTarget = { opIdx, opPlane };
            break;
          }
        }
        if (hitTarget) break;
      }

      if (hitTarget) {
        const defender = currPlayers[hitTarget.opIdx];
        if (!defender.isAI) {
          // Human defender gets a Shield Rescue Question!
          const q = generateAdventureQuestion(subjectMode, units);
          setModalData({
            type: 'shield',
            attackerIdx: pIdx,
            attackerPlaneIdx: planeIdx,
            defenderIdx: hitTarget.opIdx,
            defenderPlaneIdx: hitTarget.opPlane,
            extraTurnFromSix,
            question: q,
            selected: null,
            feedback: null
          });
          setPhase('modal_shield');
          setBannerLog(`🛡️ 撞机啦！${defender.emoji} ${defender.displayName} 快答题开启【护盾反击】！`);
          if (q.isListening && q.audioText && playAudio) {
            addSafeTimeout(() => playAudio(q.audioText), 250);
          }
          return;
        } else {
          // Bumping AI opponent sends AI back to launchpad 0!
          const bumpedPlayers = currPlayers.map((pl, idx) => {
            if (idx !== hitTarget.opIdx) return pl;
            const nextPlanes = [...pl.planes];
            nextPlanes[hitTarget.opPlane] = 0;
            return { ...pl, planes: nextPlanes };
          });
          setPlayers(bumpedPlayers);
          playCuteEffect('rocket');
          if (!actor.isAI) awardLocalStars(1);
          advanceTurn(
            bumpedPlayers,
            pIdx,
            extraTurnFromSix,
            `💥 ${actor.emoji} ${actor.displayName} 撞飞了 ${defender.emoji} ${defender.displayName}，把对方送回起点啦！`
          );
          return;
        }
      }
    }

    // 3. Special Tile Effects (only on primary roll move)
    if (allowTileTrigger && ringIdx !== null) {
      const tileType = getRingTileType(ringIdx);

      if (tileType === 'star') {
        playCuteEffect('match');
        if (!actor.isAI) awardLocalStars(1);
        advanceTurn(
          currPlayers,
          pIdx,
          extraTurnFromSix,
          `⭐ ${actor.emoji} 踩中星星加油站！${actor.isAI ? '' : '获得 +1 颗星星 ⭐！'}${extraTurnFromSix ? ' 再投一次！' : ''}`
        );
        return;
      }

      if (tileType === 'boost') {
        if (actor.isAI) {
          // AI answers correctly 55% of the time for excitement
          const aiRight = Math.random() < 0.55;
          if (aiRight) {
            const boostedPlayers = currPlayers.map((pl, idx) => {
              if (idx !== pIdx) return pl;
              const nextPlanes = [...pl.planes];
              nextPlanes[planeIdx] = Math.min(32, nextPlanes[planeIdx] + 4);
              return { ...pl, planes: nextPlanes };
            });
            playCuteEffect('rocket');
            setPlayers(boostedPlayers);
            if (boostedPlayers[pIdx].planes.every(p => p >= 32)) {
              handleVictory(boostedPlayers[pIdx]);
              return;
            }
            advanceTurn(
              boostedPlayers,
              pIdx,
              extraTurnFromSix,
              `🚀 ${actor.emoji} 答对了彩虹挑战，嗖地向前飞跃 4 格！`
            );
          } else {
            advanceTurn(currPlayers, pIdx, extraTurnFromSix, `🚀 ${actor.emoji} 彩虹挑战差一点点，停在原地继续加油！`);
          }
          return;
        }

        const q = generateAdventureQuestion(subjectMode, units);
        setModalData({
          type: 'boost',
          playerIdx: pIdx,
          planeIdx,
          extraTurnFromSix,
          question: q,
          selected: null,
          feedback: null
        });
        setPhase('modal_challenge');
        setBannerLog(`🚀 ${actor.emoji} 踩中【彩虹起飞格】！答对立即向前飞跃 4 格！`);
        if (q.isListening && q.audioText && playAudio) {
          addSafeTimeout(() => playAudio(q.audioText), 250);
        }
        return;
      }

      if (tileType === 'lucky') {
        const ev = LUCKY_EVENTS[Math.floor(Math.random() * LUCKY_EVENTS.length)];
        if (actor.isAI) {
          const luckyPlayers = currPlayers.map((pl, idx) => {
            if (idx !== pIdx) return pl;
            const nextPlanes = [...pl.planes];
            nextPlanes[planeIdx] = Math.min(32, nextPlanes[planeIdx] + Math.min(2, ev.moveDelta || 1));
            return { ...pl, planes: nextPlanes };
          });
          setPlayers(luckyPlayers);
          if (luckyPlayers[pIdx].planes.every(p => p >= 32)) {
            handleVictory(luckyPlayers[pIdx]);
            return;
          }
          advanceTurn(
            luckyPlayers,
            pIdx,
            extraTurnFromSix,
            `🎁 ${actor.emoji} 触发盲盒奖励向前小跳！`
          );
          return;
        }

        playCuteEffect('pet');
        setModalData({
          type: 'lucky',
          playerIdx: pIdx,
          planeIdx,
          extraTurnFromSix,
          event: ev
        });
        setPhase('modal_lucky');
        setBannerLog(`🎁 哇！${actor.emoji} 抽中了【${ev.title}】！`);
        if (ev.readSentence && playAudio) {
          addSafeTimeout(() => playAudio(ev.readSentence), 300);
        }
        return;
      }
    }

    // 4. Normal finish of move
    advanceTurn(
      currPlayers,
      pIdx,
      extraTurnFromSix,
      extraTurnFromSix
        ? `🎲 ${actor.emoji} 掷出 6 点大顺风！再奖励掷一次骰子！`
        : undefined
    );
  };

  // Smooth step-by-step hopping animation
  const animatePlaneMove = (currPlayers, pIdx, planeIdx, steps, roll, allowTileTrigger = true) => {
    setPhase('moving');
    setMovablePlanes([]);
    const startProg = currPlayers[pIdx].planes[planeIdx];

    // If launching from hangar (-1), hop straight to launchpad 0
    if (startProg === -1) {
      playCuteEffect('rocket');
      const launchedPlayers = currPlayers.map((pl, idx) => {
        if (idx !== pIdx) return pl;
        const nextPlanes = [...pl.planes];
        nextPlanes[planeIdx] = 0;
        return { ...pl, planes: nextPlanes };
      });
      setPlayers(launchedPlayers);
      setBannerLog(`🛫 耶！${launchedPlayers[pIdx].emoji} 第 ${planeIdx + 1} 架飞机成功起飞啦！`);
      addSafeTimeout(() => {
        resolveLanding(launchedPlayers, pIdx, planeIdx, roll, false);
      }, 420);
      return;
    }

    let stepCount = 0;
    let workingPlayers = currPlayers;

    const doNextHop = () => {
      stepCount += 1;
      playCuteEffect('hop', stepCount - 1);

      workingPlayers = workingPlayers.map((pl, idx) => {
        if (idx !== pIdx) return pl;
        const nextPlanes = [...pl.planes];
        nextPlanes[planeIdx] = Math.min(32, nextPlanes[planeIdx] + 1);
        return { ...pl, planes: nextPlanes };
      });
      setPlayers(workingPlayers);

      const newProg = workingPlayers[pIdx].planes[planeIdx];
      if (stepCount < steps && newProg < 32) {
        addSafeTimeout(doNextHop, 210);
      } else {
        addSafeTimeout(() => {
          resolveLanding(workingPlayers, pIdx, planeIdx, roll, allowTileTrigger);
        }, 260);
      }
    };

    addSafeTimeout(doNextHop, 160);
  };

  const handleRollDice = () => {
    if (phase !== 'idle' || !players) return;
    const actor = players[turnIdx];
    const roll = 1 + Math.floor(Math.random() * 6);
    setDiceValue(roll);
    setPhase('rolling');
    playCuteEffect('dice');
    setBannerLog(`🎲 ${actor.emoji} ${actor.displayName} 正在投掷骰子……`);

    addSafeTimeout(() => {
      const movable = getMovablePlanesList(actor, roll);
      if (movable.length === 0) {
        playCuteEffect('wrong');
        advanceTurn(
          players,
          turnIdx,
          roll === 6,
          `😅 ${actor.emoji} 掷出了 ${roll} 点，暂时没有飞机能起飞，换下一位！`
        );
        return;
      }

      if (actor.isAI || movable.length === 1) {
        // Choose best plane for AI (finishable > launch from hangar > furthest ahead)
        let chosen = movable[0];
        if (actor.isAI && movable.length > 1) {
          const finishable = movable.find(idx => actor.planes[idx] >= 0 && actor.planes[idx] + roll >= 32);
          const launchable = movable.find(idx => actor.planes[idx] === -1);
          if (finishable !== undefined) chosen = finishable;
          else if (launchable !== undefined) chosen = launchable;
          else chosen = movable.sort((a, b) => actor.planes[b] - actor.planes[a])[0];
        }
        setBannerLog(`✨ ${actor.emoji} ${actor.displayName} 掷出了 【${roll}】 点！`);
        animatePlaneMove(players, turnIdx, chosen, roll, roll, true);
      } else {
        setMovablePlanes(movable);
        setPhase('choosing_plane');
        setBannerLog(`✨ 掷出 【${roll}】 点！请点击棋盘上闪光的飞机，或下方按钮选择移动哪一架：`);
      }
    }, 650);
  };

  // Auto-trigger AI turn cleanly when phase is 'idle'
  useEffect(() => {
    if (phase !== 'idle' || !players) return;
    const actor = players[turnIdx];
    if (actor?.isAI) {
      const t = addSafeTimeout(() => {
        handleRollDice();
      }, 750);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, turnIdx, players]);

  const handleSelectPlane = (planeIdx) => {
    if (phase !== 'choosing_plane' || !movablePlanes.includes(planeIdx)) return;
    animatePlaneMove(players, turnIdx, planeIdx, diceValue, diceValue, true);
  };

  // Modal answer handlers
  const handleChallengeAnswer = (opt) => {
    if (!modalData || modalData.feedback) return;
    const isCorrect = opt === modalData.question.answer;
    if (isCorrect) {
      playCuteEffect(modalData.type === 'shield' ? 'shield' : 'rocket');
      awardLocalStars(1);
    } else {
      playCuteEffect('wrong');
    }
    setModalData(prev => ({
      ...prev,
      selected: opt,
      feedback: { isCorrect }
    }));
  };

  const confirmChallengeResult = () => {
    if (!modalData || !modalData.feedback) return;
    const { isCorrect } = modalData.feedback;

    if (modalData.type === 'boost') {
      const { playerIdx, planeIdx, extraTurnFromSix } = modalData;
      setModalData(null);
      if (isCorrect) {
        animatePlaneMove(players, playerIdx, planeIdx, 4, extraTurnFromSix ? 6 : 1, false);
      } else {
        advanceTurn(players, playerIdx, extraTurnFromSix, '💡 记住答案啦！这轮稳稳停在当前格，继续加油！');
      }
    } else if (modalData.type === 'shield') {
      const { attackerIdx, attackerPlaneIdx, defenderIdx, defenderPlaneIdx, extraTurnFromSix } = modalData;
      setModalData(null);
      if (isCorrect) {
        // Defender shielded! Attacker bounced back 2 steps!
        const nextPlayers = players.map((pl, idx) => {
          if (idx !== attackerIdx) return pl;
          const nextPlanes = [...pl.planes];
          nextPlanes[attackerPlaneIdx] = Math.max(0, nextPlanes[attackerPlaneIdx] - 2);
          return { ...pl, planes: nextPlanes };
        });
        setPlayers(nextPlayers);
        advanceTurn(
          nextPlayers,
          attackerIdx,
          extraTurnFromSix,
          `🛡️ ${players[defenderIdx].emoji} 护盾反击成功！把对方弹退 2 格！（+1⭐）`
        );
      } else {
        // Defender goes gently back to launchpad 0
        const nextPlayers = players.map((pl, idx) => {
          if (idx !== defenderIdx) return pl;
          const nextPlanes = [...pl.planes];
          nextPlanes[defenderPlaneIdx] = 0;
          return { ...pl, planes: nextPlanes };
        });
        setPlayers(nextPlayers);
        advanceTurn(
          nextPlayers,
          attackerIdx,
          extraTurnFromSix,
          `💥 ${players[defenderIdx].emoji} 护盾未启动，先回起点整备待命！`
        );
      }
    }
  };

  const confirmLuckyEvent = () => {
    if (!modalData || modalData.type !== 'lucky') return;
    const { playerIdx, planeIdx, extraTurnFromSix, event } = modalData;
    setModalData(null);
    playCuteEffect('rocket');
    awardLocalStars(event.stars || 1);

    const willExtraTurn = extraTurnFromSix || event.extraTurn;
    if (event.moveDelta > 0) {
      animatePlaneMove(players, playerIdx, planeIdx, event.moveDelta, willExtraTurn ? 6 : 1, false);
    } else {
      advanceTurn(
        players,
        playerIdx,
        willExtraTurn,
        `🎁 ${players[playerIdx].emoji} 完成盲盒任务，获得 ${event.rewardText}`
      );
    }
  };

  if (showPrintView) {
    return <LudoPrintable units={units} onBack={() => setShowPrintView(false)} />;
  }

  // Gather active tokens grouped by grid coord `(r,c)` for crisp rendering
  const tokensByCoord = {};
  if (players) {
    players.forEach((p, pIdx) => {
      p.planes.forEach((prog, planeIdx) => {
        const [r, c] = getPieceCoord(p.idx, prog, planeIdx);
        const key = `${r},${c}`;
        if (!tokensByCoord[key]) tokensByCoord[key] = [];
        tokensByCoord[key].push({ player: p, pIdx, planeIdx, prog });
      });
    });
  }

  // Setup Screen
  if (phase === 'setup' || !players) {
    return (
      <div className="glass-card" style={{ padding: '1.75rem', maxWidth: '880px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div>
            <h2 style={{ fontSize: '1.65rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>✈️ 星光萌宠飞行棋 · 英数混合大冒险</span>
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '0.25rem' }}>
              普通格痛快飞，踩中 🚀 答题开挂飞 4 格，被撞可答题开 🛡️ 护盾，手机/iPad/电脑随时开局！
            </p>
          </div>

          <button
            className="ctrl-action-btn"
            onClick={() => setShowPrintView(true)}
            style={{ borderRadius: '999px', padding: '0.5rem 1rem', fontWeight: 'bold' }}
          >
            <Printer size={16} /> 切换家庭桌面打印版
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.1rem', marginBottom: '1.5rem' }}>
          {/* Mode */}
          <div style={{ padding: '1rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-glass)' }}>
            <div style={{ fontWeight: '800', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent-pink)' }}>
              <Users size={16} /> 1. 选择玩家阵容
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {[
                { id: 'solo_2', label: '🤖 洛洛 vs AI 对战 (2人快局)' },
                { id: 'solo_4', label: '🤖 萌宠 4 人大乱斗 (洛洛+3AI)' },
                { id: 'family_2', label: '👨‍👩‍👧 亲子双人同屏 (和爸妈玩)' },
                { id: 'family_4', label: '👨‍👩‍👧‍👦 亲子 4 人欢乐同屏' }
              ].map(m => (
                <button
                  key={m.id}
                  onClick={() => setPlayerMode(m.id)}
                  style={{
                    padding: '0.55rem 0.85rem',
                    borderRadius: '10px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: '0.88rem',
                    border: playerMode === m.id ? '2px solid var(--accent-pink)' : '1px solid var(--border-glass)',
                    background: playerMode === m.id ? 'rgba(236, 72, 153, 0.2)' : 'rgba(0,0,0,0.18)',
                    color: 'var(--text-primary)'
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Plane count & pace */}
          <div style={{ padding: '1rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-glass)' }}>
            <div style={{ fontWeight: '800', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--accent-cyan)' }}>
              <Rocket size={16} /> 2. 选择节奏难度
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <button
                onClick={() => setPlanesCount(1)}
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '10px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '0.88rem',
                  border: planesCount === 1 ? '2px solid var(--accent-cyan)' : '1px solid var(--border-glass)',
                  background: planesCount === 1 ? 'rgba(6, 182, 212, 0.2)' : 'rgba(0,0,0,0.18)',
                  color: 'var(--text-primary)'
                }}
              >
                <div>⚡ 极速单机局（约 5 分钟）</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 'normal', marginTop: '0.15rem' }}>
                  每方 1 架飞机，开局即在起跑线，一局超爽快！
                </div>
              </button>
              <button
                onClick={() => setPlanesCount(2)}
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '10px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '0.88rem',
                  border: planesCount === 2 ? '2px solid var(--accent-cyan)' : '1px solid var(--border-glass)',
                  background: planesCount === 2 ? 'rgba(6, 182, 212, 0.2)' : 'rgba(0,0,0,0.18)',
                  color: 'var(--text-primary)'
                }}
              >
                <div>✈️ 经典双机局（约 10 分钟）</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 'normal', marginTop: '0.15rem' }}>
                  每方 2 架飞机（先送 1 架出门，掷 5 或 6 起飞第 2 架）！
                </div>
              </button>
            </div>
          </div>

          {/* Question Mix */}
          <div style={{ padding: '1rem', borderRadius: '14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-glass)' }}>
            <div style={{ fontWeight: '800', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#fbbf24' }}>
              <Sparkles size={16} /> 3. 选择挑战题库口味
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {[
                { id: 'mixed', label: '🌈 英数混合大冒险 (推荐)', desc: '2A 英语听音/词义 + 二年级乘除口算' },
                { id: 'english', label: '🇬🇧 纯 2A 英语闯关', desc: '全册 2A 核心词汇 + AI 语音读题' },
                { id: 'math', label: '🧮 纯二年级数学口算', desc: '乘除法口诀 / 有余数除法 / 加减' }
              ].map(s => (
                <button
                  key={s.id}
                  onClick={() => setSubjectMode(s.id)}
                  style={{
                    padding: '0.55rem 0.85rem',
                    borderRadius: '10px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: '0.88rem',
                    border: subjectMode === s.id ? '2px solid #fbbf24' : '1px solid var(--border-glass)',
                    background: subjectMode === s.id ? 'rgba(251, 191, 36, 0.2)' : 'rgba(0,0,0,0.18)',
                    color: 'var(--text-primary)'
                  }}
                >
                  <div>{s.label}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', fontWeight: 'normal' }}>{s.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <button
            className="action-btn"
            onClick={startNewGame}
            style={{
              padding: '0.85rem 2.75rem',
              fontSize: '1.15rem',
              fontWeight: '900',
              borderRadius: '999px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 0 25px rgba(236, 72, 153, 0.45)'
            }}
          >
            <Play size={20} fill="#fff" /> 出发起飞！开始飞行棋大冒险 ✈️
          </button>
        </div>
      </div>
    );
  }

  const currActor = players[turnIdx];

  return (
    <div className="ludo-arena-container">
      {/* Top Action Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="ctrl-action-btn"
            onClick={() => { clearAllTimers(); setPhase('setup'); setPlayers(null); }}
            style={{ borderRadius: '999px', padding: '0.4rem 0.9rem', fontSize: '0.85rem' }}
          >
            ⚙️ 重新设置模式
          </button>
          <button
            className="ctrl-action-btn"
            onClick={() => setShowPrintView(true)}
            style={{ borderRadius: '999px', padding: '0.4rem 0.9rem', fontSize: '0.85rem' }}
          >
            <Printer size={15} /> 打印桌面棋盘+卡牌
          </button>
        </div>

        <div style={{ fontSize: '0.88rem', fontWeight: 'bold', color: '#fbbf24' }}>
          本局已赚取：+{sessionStars} ⭐
        </div>
      </div>

      {/* Live Commentary Banner */}
      <div className="glass-card" style={{
        padding: '0.75rem 1.15rem',
        marginBottom: '1rem',
        border: `1.5px solid ${currActor.color}`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.5rem'
      }}>
        <div style={{ fontWeight: '800', fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.3rem' }}>{currActor.emoji}</span>
          <span>{bannerLog}</span>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {subjectMode === 'mixed' ? '🌈 英数混合题库' : subjectMode === 'english' ? '🇬🇧 2A英语题库' : '🧮 二年级数学题库'}
        </span>
      </div>

      {/* Main Layout: 9x9 Board + Control Sidebar */}
      <div className="ludo-main-layout">
        {/* 9x9 Responsive Interactive Board */}
        <div className="ludo-board glass-card">
          {Array.from({ length: 81 }).map((_, cellIdx) => {
            const r = Math.floor(cellIdx / 9);
            const c = cellIdx % 9;
            const key = `${r},${c}`;
            const cellTokens = tokensByCoord[key] || [];

            let cellStyle = { background: 'transparent', border: 'none' };
            let icon = '';
            let sub = '';

            if (r === 4 && c === 4) {
              cellStyle = {
                background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.45), rgba(236, 72, 153, 0.45))',
                border: '2px solid #fbbf24'
              };
              icon = '👑';
              sub = '城堡';
            } else if (key in ringByCoord) {
              const ringIdx = ringByCoord[key];
              const tileType = getRingTileType(ringIdx);
              const startOwner = LUDO_PLAYERS.find(p => p.startRing === ringIdx);

              if (startOwner) {
                cellStyle = { background: startOwner.lightBg, border: `2px solid ${startOwner.color}` };
                icon = '🛫';
                sub = '起点';
              } else if (tileType === 'boost') {
                cellStyle = { background: 'rgba(59, 130, 246, 0.24)', border: '1.5px solid #60a5fa' };
                icon = '🚀';
                sub = '+4格';
              } else if (tileType === 'lucky') {
                cellStyle = { background: 'rgba(236, 72, 153, 0.24)', border: '1.5px solid #f472b6' };
                icon = '🎁';
                sub = '盲盒';
              } else if (tileType === 'star') {
                cellStyle = { background: 'rgba(251, 191, 36, 0.2)', border: '1.5px solid #fbbf24' };
                icon = '⭐';
                sub = '+1星';
              } else if (tileType === 'safe') {
                cellStyle = { background: 'rgba(16, 185, 129, 0.18)', border: '1.5px solid #34d399' };
                icon = '🛡️';
              } else {
                cellStyle = { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)' };
              }
            } else if (key in homeLaneByCoord) {
              const { player, step } = homeLaneByCoord[key];
              cellStyle = { background: player.lightBg, border: `1.5px dashed ${player.color}` };
              sub = `冲${step}`;
            } else if (key in hangarByCoord) {
              const { player, slotIdx } = hangarByCoord[key];
              if (slotIdx < planesCount) {
                cellStyle = { background: player.lightBg, border: `1.5px solid ${player.color}` };
                sub = slotIdx === 0 ? player.name.slice(0, 2) : '机库';
              }
            }

            return (
              <div key={key} className="ludo-cell" style={cellStyle}>
                {icon && <span className="ludo-cell-icon">{icon}</span>}
                {sub && <span className="ludo-cell-sub">{sub}</span>}

                {/* Tokens standing on this cell */}
                {cellTokens.map((tk, tIdx) => {
                  const isMovableChoice =
                    phase === 'choosing_plane' &&
                    tk.pIdx === turnIdx &&
                    movablePlanes.includes(tk.planeIdx);
                  const offsetAngle = (tIdx / Math.max(1, cellTokens.length)) * Math.PI * 2;
                  const dist = cellTokens.length > 1 ? 8 : 0;
                  const tx = Math.round(Math.cos(offsetAngle) * dist);
                  const ty = Math.round(Math.sin(offsetAngle) * dist);

                  return (
                    <button
                      key={`${tk.pIdx}-${tk.planeIdx}`}
                      onClick={() => handleSelectPlane(tk.planeIdx)}
                      disabled={!isMovableChoice}
                      className={`ludo-token ${isMovableChoice ? 'selectable' : ''} ${phase === 'moving' && tk.pIdx === turnIdx ? 'hopping' : ''}`}
                      style={{
                        background: tk.player.color,
                        transform: `translate(${tx}px, ${ty}px)`,
                        cursor: isMovableChoice ? 'pointer' : 'default'
                      }}
                      title={`${tk.player.name} #${tk.planeIdx + 1}`}
                    >
                      <span>{tk.player.emoji}</span>
                      {planesCount > 1 && <span className="ludo-token-badge">{tk.planeIdx + 1}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Right Side Controls: Players & 3D Dice */}
        <div className="ludo-sidebar">
          {/* Player Cards */}
          <div className="glass-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {players.map((p, idx) => {
              const isTurn = idx === turnIdx;
              return (
                <div
                  key={p.id}
                  style={{
                    padding: '0.6rem 0.85rem',
                    borderRadius: '12px',
                    background: isTurn ? p.lightBg : 'rgba(255,255,255,0.03)',
                    border: isTurn ? `2px solid ${p.color}` : '1px solid var(--border-glass)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.4rem' }}>{p.emoji}</span>
                    <div>
                      <div style={{ fontWeight: '800', fontSize: '0.92rem' }}>{p.displayName}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        {p.planes.map((prog, pi) => (
                          <span key={pi} style={{ marginRight: '0.45rem' }}>
                            #{pi + 1}: {prog === -1 ? '🛫待命' : prog >= 32 ? '👑到家' : `已飞${prog}/32`}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  {isTurn && (
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: '900',
                      padding: '0.15rem 0.5rem',
                      borderRadius: '999px',
                      background: p.color,
                      color: '#fff'
                    }}>
                      行动中
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3D Dice & Action Panel */}
          <div className="glass-card" style={{ padding: '1.35rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <div className="ludo-dice-scene" onClick={handleRollDice} style={{ cursor: phase === 'idle' && !currActor.isAI ? 'pointer' : 'default' }}>
              <div className={`ludo-dice-cube ${phase === 'rolling' ? 'rolling' : `show-${diceValue}`}`}>
                <div className="ludo-dice-face face-1"><DiceFace value={1} /></div>
                <div className="ludo-dice-face face-2"><DiceFace value={2} /></div>
                <div className="ludo-dice-face face-3"><DiceFace value={3} /></div>
                <div className="ludo-dice-face face-4"><DiceFace value={4} /></div>
                <div className="ludo-dice-face face-5"><DiceFace value={5} /></div>
                <div className="ludo-dice-face face-6"><DiceFace value={6} /></div>
              </div>
            </div>

            {phase === 'choosing_plane' ? (
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 'bold', color: 'var(--accent-cyan)' }}>
                  点出你要移动的飞机（掷出 {diceValue} 点）：
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                  {movablePlanes.map(pi => (
                    <button
                      key={pi}
                      className="action-btn"
                      onClick={() => handleSelectPlane(pi)}
                      style={{ padding: '0.5rem 1rem', borderRadius: '999px', fontSize: '0.9rem' }}
                    >
                      {currActor.planes[pi] === -1 ? `🛫 起飞 ${pi + 1}号机` : `✈️ 移动 ${pi + 1}号机`}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button
                className="action-btn"
                onClick={handleRollDice}
                disabled={phase !== 'idle' || currActor.isAI}
                style={{
                  width: '100%',
                  padding: '0.85rem 1.25rem',
                  borderRadius: '999px',
                  fontSize: '1.1rem',
                  fontWeight: '900',
                  opacity: phase !== 'idle' || currActor.isAI ? 0.65 : 1,
                  background: `linear-gradient(135deg, ${currActor.color}, #8b5cf6)`
                }}
              >
                {currActor.isAI
                  ? `🤖 ${currActor.displayName} 思考中…`
                  : phase === 'rolling'
                    ? '🎲 骰子翻滚中…'
                    : phase === 'moving'
                      ? '✈️ 飞机跳跃前进中…'
                      : `🎲 ${currActor.emoji} 点击掷骰子！`}
              </button>
            )}

            {/* Mini Legend */}
            <div style={{
              width: '100%',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '0.4rem',
              fontSize: '0.76rem',
              color: 'var(--text-secondary)',
              textAlign: 'left',
              paddingTop: '0.5rem',
              borderTop: '1px solid var(--border-glass)'
            }}>
              <div>🚀 <strong>彩虹挑战</strong>：答对飞+4格</div>
              <div>🎁 <strong>幸运盲盒</strong>：亲子趣味奖</div>
              <div>⭐ <strong>星星站点</strong>：直接领+1⭐</div>
              <div>🛡️ <strong>撞机护盾</strong>：答对弹退对手</div>
            </div>
          </div>
        </div>
      </div>

      {/* Challenge / Shield Quiz Modal */}
      {(phase === 'modal_challenge' || phase === 'modal_shield') && modalData && (
        <div className="ludo-modal-backdrop">
          <div className="glass-card ludo-modal-card" style={{ border: `2px solid ${modalData.type === 'shield' ? '#34d399' : '#60a5fa'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{
                padding: '0.25rem 0.75rem',
                borderRadius: '999px',
                fontWeight: '800',
                fontSize: '0.85rem',
                background: modalData.type === 'shield' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(59, 130, 246, 0.2)',
                color: modalData.type === 'shield' ? '#34d399' : '#60a5fa'
              }}>
                {modalData.type === 'shield' ? '🛡️ 撞机护盾救命挑战！' : '🚀 彩虹捷径冲刺挑战！'}
              </span>

              {modalData.question.audioText && (
                <button
                  onClick={() => playAudio && playAudio(modalData.question.audioText)}
                  style={{
                    background: 'rgba(236, 72, 153, 0.2)',
                    border: '1px solid var(--accent-pink)',
                    color: 'var(--text-primary)',
                    padding: '0.3rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.82rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.3rem'
                  }}
                >
                  <Volume2 size={15} /> 听考官读英语
                </button>
              )}
            </div>

            <div style={{ fontSize: '1.22rem', fontWeight: '800', lineHeight: 1.5, marginBottom: '1rem' }}>
              {modalData.question.prompt}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.65rem' }}>
              {modalData.question.options.map((opt, idx) => {
                const isChosen = modalData.selected === opt;
                const isRight = opt === modalData.question.answer;
                let bg = 'rgba(255,255,255,0.05)';
                let border = 'var(--border-glass)';
                let color = 'var(--text-primary)';

                if (modalData.feedback) {
                  if (isRight) {
                    bg = 'rgba(16, 185, 129, 0.25)';
                    border = '#10b981';
                    color = '#10b981';
                  } else if (isChosen) {
                    bg = 'rgba(239, 68, 68, 0.25)';
                    border = '#ef4444';
                    color = '#ef4444';
                  }
                }

                return (
                  <button
                    key={idx}
                    onClick={() => handleChallengeAnswer(opt)}
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      border: `1.5px solid ${border}`,
                      background: bg,
                      color,
                      fontWeight: '800',
                      fontSize: '1rem',
                      cursor: modalData.feedback ? 'default' : 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    {String.fromCharCode(65 + idx)}. {opt}
                  </button>
                );
              })}
            </div>

            {modalData.feedback && (
              <div style={{
                marginTop: '1rem',
                padding: '0.85rem 1rem',
                borderRadius: '12px',
                background: modalData.feedback.isCorrect ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                borderLeft: `4px solid ${modalData.feedback.isCorrect ? '#10b981' : '#f59e0b'}`
              }}>
                <div style={{ fontWeight: '800', marginBottom: '0.25rem', color: modalData.feedback.isCorrect ? '#10b981' : '#fbbf24' }}>
                  {modalData.feedback.isCorrect
                    ? (modalData.type === 'shield' ? '🛡️ 太机智了！护盾开启反击成功 (+1⭐)！' : '🚀 太棒了！立刻向前飞跃 4 格 (+1⭐)！')
                    : (modalData.type === 'shield' ? '💡 没关系，记住答案，先退回起点随时再追回来！' : '💡 没关系，不扣分也不倒退！记住这个小知识：')}
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                  {modalData.question.explanation}
                </div>
                <button
                  className="action-btn"
                  onClick={confirmChallengeResult}
                  style={{ borderRadius: '999px', padding: '0.55rem 1.5rem', fontWeight: '800' }}
                >
                  {modalData.feedback.isCorrect && modalData.type === 'boost' ? '嗖！起飞 +4 格 🚀' : '继续游戏 ✨'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Lucky Blind-Box Modal */}
      {phase === 'modal_lucky' && modalData && (
        <div className="ludo-modal-backdrop">
          <div className="glass-card ludo-modal-card" style={{ border: '2px solid var(--accent-pink)', textAlign: 'center' }}>
            <div style={{ fontSize: '3.2rem', marginBottom: '0.25rem' }}>{modalData.event.emoji}</div>
            <h3 style={{ fontSize: '1.4rem', color: 'var(--accent-pink)', marginBottom: '0.5rem' }}>
              {modalData.event.title}
            </h3>
            <p style={{ fontSize: '1rem', color: 'var(--text-primary)', lineHeight: 1.5, marginBottom: '0.75rem' }}>
              {modalData.event.desc}
            </p>

            {modalData.event.readSentence && (
              <div
                onClick={() => playAudio && playAudio(modalData.event.readSentence)}
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '12px',
                  background: 'rgba(236, 72, 153, 0.14)',
                  border: '1px solid var(--accent-pink)',
                  cursor: 'pointer',
                  marginBottom: '0.85rem'
                }}
              >
                <div style={{ fontWeight: '900', fontSize: '1.15rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
                  <Volume2 size={18} /> "{modalData.event.readSentence}"
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  {modalData.event.readCn}（点击可跟读）
                </div>
              </div>
            )}

            <div style={{ fontWeight: '800', color: '#fbbf24', marginBottom: '1rem', fontSize: '1.05rem' }}>
              {modalData.event.rewardText}
            </div>

            <button
              className="action-btn"
              onClick={confirmLuckyEvent}
              style={{ borderRadius: '999px', padding: '0.65rem 2rem', fontWeight: '900' }}
            >
              ✅ 我完成啦！领取奖励 🎁
            </button>
          </div>
        </div>
      )}

      {/* Victory Modal */}
      {phase === 'won' && winner && (
        <div className="ludo-modal-backdrop">
          <div className="glass-card ludo-modal-card" style={{ border: '2px solid #fbbf24', textAlign: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: '0.25rem' }}>🏆</div>
            <h2 style={{ fontSize: '1.75rem', marginBottom: '0.4rem' }}>
              {winner.emoji} {winner.displayName} 获得胜利！
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', marginBottom: '1rem' }}>
              本局一共收获了 <strong>+{sessionStars} 颗星星 ⭐</strong>，快去看看有没有解锁新贴纸吧！
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                className="action-btn"
                onClick={startNewGame}
                style={{ borderRadius: '999px', padding: '0.65rem 1.75rem' }}
              >
                <RefreshCw size={16} /> 再来一局！
              </button>
              <button
                className="ctrl-action-btn"
                onClick={() => setPhase('setup')}
                style={{ borderRadius: '999px', padding: '0.65rem 1.5rem' }}
              >
                换个模式玩
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
