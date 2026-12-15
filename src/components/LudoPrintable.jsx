import React, { useState, useMemo } from 'react'
import { Printer, RefreshCw, ChevronLeft, Sparkles } from 'lucide-react'
import {
  LUDO_PLAYERS,
  OUTER_RING,
  SAFE_RING_INDICES,
  BOOST_RING_INDICES,
  LUCKY_RING_INDICES,
  STAR_RING_INDICES,
  getRingTileType,
  generatePrintableDeck
} from '../utils/ludoEngine'

export default function LudoPrintable({ units = [], grade = '2a', onBack }) {
  const [deckSeed, setDeckSeed] = useState(0);

  const deck = useMemo(() => {
    return generatePrintableDeck(units);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units, deckSeed]);

  // Build 9x9 cell lookup for printing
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="ludo-printable-wrapper" style={{ maxWidth: '960px', margin: '0 auto' }}>
      {/* Non-print Control Bar */}
      <div className="no-print" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem',
        padding: '1rem 1.25rem',
        marginBottom: '1.25rem',
        borderRadius: '14px',
        background: 'rgba(0,0,0,0.2)',
        border: '1px solid var(--border-glass)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {onBack && (
            <button
              className="ctrl-action-btn"
              onClick={onBack}
              style={{ borderRadius: '999px', padding: '0.45rem 1rem' }}
            >
              <ChevronLeft size={16} /> 返回网页飞行棋
            </button>
          )}
          <div>
            <div style={{ fontWeight: '800', fontSize: '1.05rem', color: 'var(--text-primary)' }}>
              🖨️ 家庭桌面打印版 · 英数大冒险飞行棋
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              共 2 页：第 1 页彩色棋盘 + 规则，第 2 页 18 张裁剪任务卡 + 8 枚棋子（打印时请勾选“背景图形”）
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            className="ctrl-action-btn"
            onClick={() => setDeckSeed(s => s + 1)}
            style={{ borderRadius: '999px', padding: '0.48rem 1rem' }}
          >
            <RefreshCw size={15} /> 换一批题卡
          </button>
          <button
            className="action-btn"
            onClick={handlePrint}
            style={{ borderRadius: '999px', padding: '0.5rem 1.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Printer size={17} /> 立即打印 (A4/A3)
          </button>
        </div>
      </div>

      {/* Printable Sheet Container */}
      <div className="ludo-printable-sheet">
        {/* PAGE 1: BOARD & RULES */}
        <div className="ludo-print-page">
          <div style={{ textAlign: 'center', marginBottom: '12px' }}>
            <h1 style={{ fontSize: '22px', margin: '0 0 4px', color: '#1e1b4b', fontWeight: 900 }}>
              ✈️ 星光萌宠飞行棋 · 英数混合大冒险（{grade.toUpperCase()} 同步版）
            </h1>
            <p style={{ fontSize: '12px', color: '#4b5563', margin: 0 }}>
              沈礼洛专属亲子桌面游戏 · 准备一颗实体骰子，裁下第 2 页棋子与任务卡即可全家开玩！
            </p>
          </div>

          {/* 9x9 Printable Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(9, 1fr)',
            gridTemplateRows: 'repeat(9, 1fr)',
            gap: '4px',
            width: '100%',
            maxWidth: '580px',
            aspectRatio: '1 / 1',
            margin: '0 auto 14px',
            padding: '8px',
            background: '#fdf4ff',
            border: '2.5px solid #9333ea',
            borderRadius: '16px'
          }}>
            {Array.from({ length: 81 }).map((_, cellIdx) => {
              const r = Math.floor(cellIdx / 9);
              const c = cellIdx % 9;
              const key = `${r},${c}`;

              // Center Starlight Castle
              if (r === 4 && c === 4) {
                return (
                  <div key={key} style={{
                    background: 'linear-gradient(135deg, #fde047, #f9a8d4)',
                    border: '2px solid #eab308',
                    borderRadius: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 900,
                    color: '#713f12',
                    lineHeight: 1.15
                  }}>
                    <span style={{ fontSize: '20px' }}>👑</span>
                    <span>终点</span>
                  </div>
                );
              }

              // Outer ring tile
              if (key in ringByCoord) {
                const ringIdx = ringByCoord[key];
                const tileType = getRingTileType(ringIdx);
                const startOwner = LUDO_PLAYERS.find(p => p.startRing === ringIdx);

                let bg = '#ffffff';
                let border = '#d8b4fe';
                let icon = '';
                let sub = `${ringIdx + 1}`;

                if (startOwner) {
                  bg = startOwner.printBg;
                  border = startOwner.printBorder;
                  icon = startOwner.emoji;
                  sub = '起点';
                } else if (tileType === 'boost') {
                  bg = '#dbeafe';
                  border = '#2563eb';
                  icon = '🚀';
                  sub = '挑战+4';
                } else if (tileType === 'lucky') {
                  bg = '#fce7f3';
                  border = '#db2777';
                  icon = '🎁';
                  sub = '盲盒';
                } else if (tileType === 'star') {
                  bg = '#fef9c3';
                  border = '#ca8a04';
                  icon = '⭐';
                  sub = '+1星';
                } else if (tileType === 'safe') {
                  bg = '#dcfce7';
                  border = '#16a34a';
                  icon = '🛡️';
                  sub = '安全';
                }

                return (
                  <div key={key} style={{
                    background: bg,
                    border: `1.8px solid ${border}`,
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px',
                    fontWeight: 800,
                    color: '#1f2937',
                    lineHeight: 1.05
                  }}>
                    {icon ? <span style={{ fontSize: '16px' }}>{icon}</span> : <span style={{ fontSize: '11px', color: '#9ca3af' }}>●</span>}
                    <span>{sub}</span>
                  </div>
                );
              }

              // Colored Home Lane
              if (key in homeLaneByCoord) {
                const { player, step } = homeLaneByCoord[key];
                return (
                  <div key={key} style={{
                    background: player.printBg,
                    border: `1.8px dashed ${player.printBorder}`,
                    borderRadius: '8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    fontWeight: 900,
                    color: player.printBorder
                  }}>
                    <span>{player.emoji}</span>
                    <span>冲{step}</span>
                  </div>
                );
              }

              // Team Hangar slot
              if (key in hangarByCoord) {
                const { player, slotIdx } = hangarByCoord[key];
                return (
                  <div key={key} style={{
                    background: player.printBg,
                    border: `1.5px solid ${player.printBorder}`,
                    borderRadius: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '9px',
                    fontWeight: 800,
                    color: '#374151'
                  }}>
                    <span style={{ fontSize: '16px' }}>{slotIdx < 2 ? player.emoji : '🛫'}</span>
                    <span>{slotIdx === 0 ? player.name.slice(0, 3) : '停机位'}</span>
                  </div>
                );
              }

              // Empty inner decorative space
              return <div key={key} style={{ background: 'transparent' }} />;
            })}
          </div>

          {/* Printable Kid-Friendly Rules Box */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '8px',
            padding: '10px 14px',
            background: '#f8fafc',
            border: '1.5px solid #cbd5e1',
            borderRadius: '10px',
            fontSize: '11px',
            color: '#1f2937',
            lineHeight: 1.45
          }}>
            <div><strong>🛫 起飞规则：</strong>每方选 1–2 枚棋子（1 枚开局直接放【起点】；2 枚放停机位，掷出 <strong>5 或 6</strong> 起飞，掷出 <strong>6</strong> 再投一次）。</div>
            <div><strong>🚀 挑战格（蓝）：</strong>踩中抽 1 张【英数挑战卡】，答对直接<strong>向前飞跃 4 格</strong>；答错不扣分不倒退！</div>
            <div><strong>🎁 盲盒格（粉）：</strong>踩中抽 1 张【亲子幸运盲盒】，完成亲子拥抱/英文朗读/小任务即享额外奖励！</div>
            <div><strong>🛡️ 撞机护盾：</strong>踩到非安全区（🛡️）对手时，被撞者可抽 1 张挑战卡护体：答对反将对手弹退 2 格，答错回起点！</div>
          </div>
        </div>

        {/* PAGE 2: CUTOUT CHALLENGE CARDS + LUCKY CARDS + PIECES */}
        <div className="ludo-print-page ludo-page-break">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1.5px dashed #9ca3af', paddingBottom: '6px' }}>
            <h2 style={{ fontSize: '16px', margin: 0, color: '#1e1b4b', fontWeight: 900 }}>
              ✂️ 第 2 页：剪下英数挑战卡、亲子盲盒卡与萌宠棋子
            </h2>
            <span style={{ fontSize: '11px', color: '#6b7280' }}>
              （建议洗牌后背面朝上分成两叠放桌边）
            </span>
          </div>

          {/* 12 Challenge Cards */}
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#1d4ed8', marginBottom: '5px' }}>
            🚀 英数混合挑战卡（共 12 张 · 踩中 🚀 或触发 🛡️ 护盾时抽取）
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '6px',
            marginBottom: '12px'
          }}>
            {deck.challenges.map(card => (
              <div key={card.id} style={{
                border: card.type === 'english' ? '1.5px dashed #9333ea' : '1.5px dashed #0284c7',
                background: card.type === 'english' ? '#faf5ff' : '#f0f9ff',
                borderRadius: '8px',
                padding: '7px 9px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '76px'
              }}>
                <div>
                  <div style={{ fontSize: '9px', fontWeight: 800, color: card.type === 'english' ? '#7e22ce' : '#0369a1', marginBottom: '2px' }}>
                    {card.badge}
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#111827', lineHeight: 1.3 }}>
                    {card.prompt}
                  </div>
                </div>
                <div style={{ fontSize: '9px', color: '#6b7280', borderTop: '1px dotted #d1d5db', paddingTop: '3px', marginTop: '4px' }}>
                  参考答案：<strong>{card.answer}</strong>
                </div>
              </div>
            ))}
          </div>

          {/* 6 Lucky Cards */}
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#be185d', marginBottom: '5px' }}>
            🎁 亲子幸运盲盒卡（共 6 张 · 踩中 🎁 格时抽取）
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '6px',
            marginBottom: '12px'
          }}>
            {deck.luckies.map(ev => (
              <div key={ev.id} style={{
                border: '1.5px dashed #db2777',
                background: '#fdf2f8',
                borderRadius: '8px',
                padding: '7px 9px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '76px'
              }}>
                <div>
                  <div style={{ fontSize: '10px', fontWeight: 900, color: '#be185d' }}>
                    {ev.emoji} {ev.title}
                  </div>
                  <div style={{ fontSize: '10px', color: '#1f2937', lineHeight: 1.3, marginTop: '2px' }}>
                    {ev.desc} {ev.readSentence ? `"${ev.readSentence}"` : ''}
                  </div>
                </div>
                <div style={{ fontSize: '9px', fontWeight: 800, color: '#9d174d', marginTop: '4px' }}>
                  {ev.rewardText}
                </div>
              </div>
            ))}
          </div>

          {/* 8 Token Cutouts */}
          <div style={{ fontSize: '12px', fontWeight: 800, color: '#374151', marginBottom: '5px' }}>
            ✂️ 萌宠棋子圆片（沿着虚线剪下，对折站立或直接放在格子里）
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {LUDO_PLAYERS.map(p => (
              <div key={p.id} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                {[1, 2].map(num => (
                  <div key={num} style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    background: p.printBg,
                    border: `2px dashed ${p.printBorder}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    fontWeight: 900,
                    color: '#111827'
                  }}>
                    <span style={{ fontSize: '20px', lineHeight: 1 }}>{p.emoji}</span>
                    <span>{p.name.slice(0, 2)}{num}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
