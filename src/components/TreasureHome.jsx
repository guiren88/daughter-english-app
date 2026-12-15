import React, { useState, useEffect, useRef } from 'react'
import { Maximize2, Minimize2, RefreshCw, ExternalLink, Sparkles, Trophy, AlertCircle } from 'lucide-react'
import { playCuteEffect } from '../utils/wordVisuals'

export default function TreasureHome({
  onAwardStars,
  onAddStudyRecord,
  onAddMistake,
  setActiveView
}) {
  const [iframeKey, setIframeKey] = useState(0)
  const [isCssFullscreen, setIsCssFullscreen] = useState(false)
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  const [toast, setToast] = useState(null) // { kind: 'star' | 'chapter' | 'mistake', text: string }
  const [sessionStars, setSessionStars] = useState(0)

  const containerRef = useRef(null)
  const toastTimerRef = useRef(null)

  // Keep latest callbacks in refs so the message listener always calls fresh handlers
  const callbacksRef = useRef({ onAwardStars, onAddStudyRecord, onAddMistake, setActiveView })
  useEffect(() => {
    callbacksRef.current = { onAwardStars, onAddStudyRecord, onAddMistake, setActiveView }
  }, [onAwardStars, onAddStudyRecord, onAddMistake, setActiveView])

  const showToast = (kind, text, durationMs = 4200) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ kind, text })
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, durationMs)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Sync native fullscreen exit (e.g. Esc key)
  useEffect(() => {
    const handleFsChange = () => {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement
      const active = Boolean(fsEl && containerRef.current && fsEl === containerRef.current)
      setIsNativeFullscreen(active)
      if (!active) setIsCssFullscreen(false)
    }
    document.addEventListener('fullscreenchange', handleFsChange)
    document.addEventListener('webkitfullscreenchange', handleFsChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange)
      document.removeEventListener('webkitfullscreenchange', handleFsChange)
    }
  }, [])

  // Listen for same-origin postMessage events from /treasure-home/index.html
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.origin !== window.location.origin) return
      const data = event.data
      if (!data || data.source !== 'treasure-home') return

      const cbs = callbacksRef.current

      if (data.type === 'star_earned') {
        const delta = typeof data.delta === 'number' && data.delta > 0 ? data.delta : 1
        cbs.onAwardStars?.(delta)
        setSessionStars((prev) => prev + delta)
        playCuteEffect('match')
        const wordLabel = data.word ? `“${data.word}”` : '宝藏词'
        showToast('star', `⭐ 寻宝成功找到 ${wordLabel}！主站星星 +${delta}`)
      } else if (data.type === 'chapter_completed') {
        const bonus = typeof data.bonusStars === 'number' && data.bonusStars > 0 ? data.bonusStars : 3
        cbs.onAwardStars?.(bonus)
        setSessionStars((prev) => prev + bonus)
        playCuteEffect('win')

        const unitName = data.unit || '3D寻宝屋'
        const stepsCount = data.stepsCount || 5
        cbs.onAddStudyRecord?.({
          date: new Date().toISOString().split('T')[0],
          grade: '2a',
          unitTitle: data.title ? `🏰 3D寻宝 · ${unitName} ${data.title}` : `🏰 3D寻宝 · ${unitName}`,
          unit: unitName,
          mode: 'treasure_home',
          type: 'treasure_home',
          title: data.title || '',
          score: 100,
          correctCount: stepsCount,
          totalCount: stepsCount
        })

        showToast(
          'chapter',
          `🎉 通关 ${unitName}！额外奖励 +${bonus} ⭐，已记入今日学习打卡！`,
          5500
        )
      } else if (data.type === 'mistake_recorded') {
        if (data.word) {
          cbs.onAddMistake?.({
            word: data.word,
            translation: data.translation || '',
            unit: '3D寻宝屋'
          })
          showToast('mistake', `📕 已将 "${data.word}" 同步到主站错题本，待会一起消灭它！`, 3600)
        }
      } else if (data.type === 'go_quiz') {
        if (isNativeFullscreen && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {})
        }
        setIsCssFullscreen(false)
        cbs.setActiveView?.('quiz')
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isNativeFullscreen])

  const isFullscreen = isNativeFullscreen || isCssFullscreen

  const toggleFullscreen = async () => {
    const el = containerRef.current
    if (!el) return

    if (isFullscreen) {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        try {
          if (document.exitFullscreen) await document.exitFullscreen()
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen()
        } catch {
          // ignore
        }
      }
      setIsCssFullscreen(false)
      setIsNativeFullscreen(false)
      return
    }

    const reqFs = el.requestFullscreen || el.webkitRequestFullscreen
    if (typeof reqFs === 'function') {
      try {
        await reqFs.call(el)
        setIsNativeFullscreen(true)
        return
      } catch {
        // Fallback for iPad / Safari / restricted containers
      }
    }
    setIsCssFullscreen(true)
  }

  return (
    <div
      ref={containerRef}
      className="glass-card"
      style={
        isCssFullscreen
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              borderRadius: 0,
              padding: '0.75rem 1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              background: 'rgba(15, 23, 42, 0.98)'
            }
          : {
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              position: 'relative',
              overflow: 'hidden'
            }
      }
    >
      {/* Header Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.35rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <span>🏰 3D 英语寻宝屋 · Treasure Home</span>
          </h2>
          <span
            style={{
              fontSize: '0.8rem',
              background: 'linear-gradient(135deg, #10b981, #0ea5e9)',
              color: '#fff',
              padding: '0.2rem 0.7rem',
              borderRadius: '999px',
              fontWeight: 'bold',
              boxShadow: '0 2px 10px rgba(16, 185, 129, 0.3)'
            }}
          >
            2A U1–U5 · 寻宝星星实时同步 ⭐
          </span>
          {sessionStars > 0 && (
            <span
              style={{
                fontSize: '0.8rem',
                background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                color: '#1e1b4b',
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                fontWeight: '800'
              }}
            >
              本次已同步 +{sessionStars} ⭐
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ctrl-action-btn"
            onClick={toggleFullscreen}
            style={{
              padding: '0.45rem 0.9rem',
              borderRadius: '999px',
              background: isFullscreen
                ? 'linear-gradient(135deg, #ef4444, #f97316)'
                : 'linear-gradient(135deg, var(--accent-violet), var(--accent-pink))',
              color: '#fff',
              border: 'none',
              fontWeight: 'bold'
            }}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullscreen ? '退出全屏' : '⛶ 全屏探索'}</span>
          </button>

          <button
            type="button"
            className="ctrl-action-btn"
            onClick={() => setIframeKey((k) => k + 1)}
            style={{ padding: '0.45rem 0.85rem', borderRadius: '999px' }}
            title="重新加载 3D 世界"
          >
            <RefreshCw size={15} />
            <span>🔄 重载世界</span>
          </button>

          <a
            href="/treasure-home/index.html"
            target="_blank"
            rel="noopener noreferrer"
            className="ctrl-action-btn"
            style={{ padding: '0.45rem 0.85rem', borderRadius: '999px', textDecoration: 'none' }}
          >
            <ExternalLink size={15} />
            <span>↗️ 独立窗口打开</span>
          </a>
        </div>
      </div>

      {/* Controls Guide Strip */}
      {!isCssFullscreen && (
        <div
          style={{
            fontSize: '0.86rem',
            color: 'var(--text-secondary)',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid var(--border-glass)',
            borderRadius: '12px',
            padding: '0.55rem 0.9rem',
            lineHeight: 1.5
          }}
        >
          🖱️ 拖动旋转视角 / 点击地面或 WASD 移动 · 按顶部英文线索去卧室、农场、球场、后山寻宝 · 每 3 分钟弹出英语答题闯关 · 星星与错题自动同步到主站
        </div>
      )}

      {/* Celebratory Toast / Banner */}
      {toast && (
        <div
          className="view-transition"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
            padding: '0.6rem 1rem',
            borderRadius: '12px',
            fontWeight: '800',
            fontSize: '0.95rem',
            color: '#fff',
            background:
              toast.kind === 'chapter'
                ? 'linear-gradient(135deg, #f59e0b, #ec4899)'
                : toast.kind === 'mistake'
                  ? 'linear-gradient(135deg, #6366f1, #ec4899)'
                  : 'linear-gradient(135deg, #10b981, #059669)',
            boxShadow: '0 6px 20px rgba(0,0,0,0.25)'
          }}
        >
          {toast.kind === 'chapter' ? (
            <Trophy size={18} />
          ) : toast.kind === 'mistake' ? (
            <AlertCircle size={18} />
          ) : (
            <Sparkles size={18} />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Embedded Same-Origin 3D World */}
      <div
        style={{
          width: '100%',
          height: isFullscreen ? 'calc(100vh - 88px)' : 'clamp(560px, 75vh, 840px)',
          borderRadius: isFullscreen ? '12px' : '18px',
          overflow: 'hidden',
          border: '1.5px solid var(--border-glass)',
          background: '#7fb2e8',
          flex: isFullscreen ? 1 : 'none'
        }}
      >
        <iframe
          key={iframeKey}
          src="/treasure-home/index.html"
          title="3D 英语寻宝屋 Treasure Home"
          allow="autoplay; fullscreen"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block'
          }}
        />
      </div>
    </div>
  )
}
