import React, { useEffect, useRef, useCallback } from 'react';
import useMeetingTimer from '../hooks/useMeetingTimer.js';
import {
  Zap,
  Play,
  Pause,
  CircleStop,
} from 'lucide-react';

/**
 * Self-contained timer component that connects to the backend WebSocket
 * and renders the countdown clock, circular progress, stats, and action buttons.
 *
 * Props:
 * - meetingId: number
 * - meetingStatus: string — current meeting status from parent
 * - onStatusChange: (newStatus: string) => void — called when timer implies a status change
 * - onMeetingEnded: (finalDurationMinutes: number) => void — called when timer ends
 * - onExtend: (minutesToAdd: number) => void — called when user adds time
 * - disabledStart: boolean — whether the start button should be disabled
 */
export default function LiveTimer({ meetingId, meetingStatus, onStatusChange, onMeetingEnded, onExtend, hasControl = true, disabledStart = false }) {
  const {
    timerState,
    isConnected,
    sendStart,
    sendPause,
    sendResume,
    sendEnd,
    // sendExtend is not needed if parent handles it
  } = useMeetingTimer(meetingId);

  // ── Use refs for callbacks to avoid re-triggering effects ──
  const onStatusChangeRef = useRef(onStatusChange);
  const onMeetingEndedRef = useRef(onMeetingEnded);
  useEffect(() => { onStatusChangeRef.current = onStatusChange; }, [onStatusChange]);
  useEffect(() => { onMeetingEndedRef.current = onMeetingEnded; }, [onMeetingEnded]);

  const prevStatusRef = useRef(timerState.status);
  const hasNotifiedStartRef = useRef(false);
  const hasNotifiedEndRef = useRef(false);

  // ── Notify parent when backend timer status changes ──
  useEffect(() => {
    const prev = prevStatusRef.current;
    const curr = timerState.status;
    prevStatusRef.current = curr;

    // Skip if status hasn't actually changed
    if (prev === curr) return;

    if (curr === 'RUNNING' && !hasNotifiedStartRef.current) {
      hasNotifiedStartRef.current = true;
      onStatusChangeRef.current?.('IN_PROGRESS');
    }
    if (curr === 'ENDED' && !hasNotifiedEndRef.current) {
      hasNotifiedEndRef.current = true;
      const finalMinutes = Math.floor((timerState.elapsedSeconds || 0) / 60);
      onStatusChangeRef.current?.('COMPLETED');
      onMeetingEndedRef.current?.(finalMinutes);
    }
  }, [timerState.status, timerState.elapsedSeconds]);

  // ── Derived values ───────────────────────────────────
  const elapsed = timerState.elapsedSeconds ?? 0;
  const plannedSeconds = timerState.plannedDurationSeconds ?? 5400;
  const plannedMinutes = Math.floor(plannedSeconds / 60);
  const remainingSeconds = Math.max(plannedSeconds - elapsed, 0);
  const progressPercent = plannedSeconds > 0 ? (elapsed / plannedSeconds) * 100 : 0;
  const isTimeUp = remainingSeconds === 0 && timerState.status === 'RUNNING';

  const isLive = timerState.status === 'RUNNING' || timerState.status === 'PAUSED';
  const isPaused = timerState.status === 'PAUSED';
  const isEnded = timerState.status === 'ENDED';
  const isIdle = timerState.status === 'IDLE';

  // Color classes based on remaining percentage
  const remainingPercent = plannedSeconds > 0 ? remainingSeconds / plannedSeconds : 1;
  let timerColorClass = 'timer-green';
  if (remainingPercent <= 0.15) timerColorClass = 'timer-red';
  else if (remainingPercent <= 0.35) timerColorClass = 'timer-orange';
  else if (remainingPercent <= 0.6) timerColorClass = 'timer-yellow';

  // Status styling
  const statusClass = isLive
    ? isPaused ? 'is-paused' : 'is-live'
    : isEnded ? 'is-completed' : 'is-planned';

  // ── Format helpers ───────────────────────────────────
  const formatSeconds = (totalSeconds) => {
    if (totalSeconds == null || totalSeconds < 0) return '00:00';
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatMinutes = (minutes) => {
    if (minutes == null || minutes <= 0) return '0 min';
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}h ${m}min` : `${h}h`;
  };

  // ── Render ───────────────────────────────────────────
  return (
    <div className={`timer-section ${statusClass} ${isTimeUp ? 'time-up' : ''}`}>
      <div className="timer-header">
        <Zap size={14} />
        <span>{isLive ? (isPaused ? 'En pause' : 'Temps restant') : isEnded ? 'Terminée' : 'Durée'}</span>
        {isPaused && <span className="timer-paused-badge">Pause</span>}
        {isTimeUp && <span className="timer-timeup-badge">Temps écoulé</span>}
        <span
          className="ws-indicator"
          title={isConnected ? 'WebSocket connecté' : 'WebSocket déconnecté'}
          style={{
            display: 'inline-block',
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: isConnected ? '#22c55e' : '#ef4444',
            marginLeft: 8,
            boxShadow: isConnected ? '0 0 6px #22c55e' : '0 0 6px #ef4444',
          }}
        />
      </div>

      <div className="timer-digital">
        <span className={`timer-time ${timerColorClass} ${isTimeUp ? 'timer-blink' : ''}`}>
          {formatSeconds(remainingSeconds)}
        </span>
        <span className="timer-label">
          {isTimeUp ? 'Temps écoulé !' : isLive ? 'temps restant' : isEnded ? 'durée finale' : 'durée prévue'}
        </span>
      </div>

      <div className="timer-circular-wrap">
        <svg className="timer-circular" viewBox="0 0 120 120">
          <circle className="timer-circular-bg" cx="60" cy="60" r="52" />
          <circle
            className={`timer-circular-progress ${timerColorClass}`}
            cx="60" cy="60" r="52"
            style={{
              strokeDasharray: `${2 * Math.PI * 52}`,
              strokeDashoffset: `${2 * Math.PI * 52 * (1 - Math.min(progressPercent, 100) / 100)}`,
            }}
          />
        </svg>
        <div className="timer-circular-text">
          <span className={timerColorClass}>{Math.min(Math.round(progressPercent), 100)}%</span>
        </div>
      </div>

      <div className={`timer-progress-bar ${timerColorClass}`}>
        <div className="timer-progress-fill" style={{ width: `${Math.min(progressPercent, 100)}%` }} />
      </div>

      {isTimeUp && hasControl && (
        <div className="extension-container">
          <div className="extension-banner">⏰ Temps écoulé — Prolonger ?</div>
          <div className="extension-btn-group">
            <button className="extension-btn" onClick={() => onExtend(5)}>+5 min</button>
            <button className="extension-btn" onClick={() => onExtend(10)}>+10 min</button>
            <button className="extension-btn" onClick={() => onExtend(15)}>+15 min</button>
          </div>
        </div>
      )}

      <div className="timer-stats">
        <div><span>Prévu</span><strong>{formatMinutes(plannedMinutes)}</strong></div>
        <div><span>Écoulé</span><strong>{formatMinutes(Math.floor(elapsed / 60))}</strong></div>
        <div><span>Restant</span><strong className={timerColorClass}>{formatMinutes(Math.ceil(remainingSeconds / 60))}</strong></div>
      </div>

      {hasControl && (
        <div className="timer-actions">
          {(isIdle || meetingStatus === 'SCHEDULED') && !isLive && !isEnded && !disabledStart && (
            <button 
              className="timer-btn timer-btn-primary" 
              onClick={sendStart}
              title="Démarrer la réunion"
            >
              <Play size={14} /> Démarrer
            </button>
          )}
          {isLive && (
            <>
              {isPaused ? (
                <button className="timer-btn timer-btn-primary" onClick={sendResume}>
                  <Play size={14} /> Reprendre
                </button>
              ) : (
                <button className="timer-btn" onClick={sendPause}>
                  <Pause size={14} /> Pause
                </button>
              )}
              <button className="timer-btn timer-btn-danger" onClick={sendEnd}>
                <CircleStop size={14} /> Terminer
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
