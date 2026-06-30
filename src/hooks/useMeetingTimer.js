import { useState, useEffect, useRef, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

const API_BASE_URL = 'http://172.16.20.45:8081';

/**
 * Custom hook that connects to the backend WebSocket for real-time timer state.
 * 
 * - Subscribes to /topic/meeting/{meetingId} for broadcast events
 * - Sends timer commands via REST (POST /api/meetings/{id}/timer/start|pause|resume|end)
 * - Runs a local interpolation tick (1s) ONLY when status is RUNNING for visual smoothness
 * - Server broadcast always resets the local interpolation — server is authoritative
 *
 * @param {number} meetingId
 * @returns {{ timerState, isConnected, sendStart, sendPause, sendResume, sendEnd, sendExtend }}
 */
export default function useMeetingTimer(meetingId) {
  const [timerState, setTimerState] = useState({
    status: 'IDLE',
    elapsedSeconds: 0,
    plannedDurationSeconds: 5400,
    remainingSeconds: 5400,
    startedAt: null,
    pausedAt: null,
    lastUpdatedAt: null,
  });

  const [isConnected, setIsConnected] = useState(false);
  const clientRef = useRef(null);
  const interpolationRef = useRef(null);
  const lastServerElapsedRef = useRef(0);
  const lastServerTimestampRef = useRef(null);

  // ── Auth helper ──────────────────────────────────────
  const getToken = () => localStorage.getItem('auth_token');

  const authHeaders = useCallback(() => {
    const token = getToken();
    return {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  // ── Apply a server broadcast to local state ──────────
  const applyServerState = useCallback((serverTimerState) => {
    lastServerElapsedRef.current = serverTimerState.elapsedSeconds ?? 0;
    lastServerTimestampRef.current = Date.now();

    setTimerState({
      status: serverTimerState.status ?? 'IDLE',
      elapsedSeconds: serverTimerState.elapsedSeconds ?? 0,
      plannedDurationSeconds: serverTimerState.plannedDurationSeconds ?? 5400,
      remainingSeconds: serverTimerState.remainingSeconds ?? 5400,
      startedAt: serverTimerState.startedAt ?? null,
      pausedAt: serverTimerState.pausedAt ?? null,
      lastUpdatedAt: serverTimerState.lastUpdatedAt ?? null,
    });
  }, []);

  // ── Fetch initial timer state via REST ───────────────
  const fetchInitialState = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/meetings/${meetingId}/timer`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        applyServerState(data);
      }
    } catch (err) {
      console.error('[useMeetingTimer] Failed to fetch initial state:', err);
    }
  }, [meetingId, authHeaders, applyServerState]);

  // ── STOMP WebSocket connection ───────────────────────
  useEffect(() => {
    if (!meetingId) return;

    fetchInitialState();

    const client = new Client({
      webSocketFactory: () => new SockJS(`${API_BASE_URL}/ws`),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      onConnect: () => {
        setIsConnected(true);


        client.subscribe(`/topic/meeting/${meetingId}`, (message) => {
          try {
            const broadcast = JSON.parse(message.body);
            // broadcast = { meetingId, event, timerState, timestamp }
            if (broadcast.timerState) {
              applyServerState(broadcast.timerState);
            }
          } catch (err) {
            console.error('[useMeetingTimer] Failed to parse broadcast:', err);
          }
        });
      },

      onDisconnect: () => {
        setIsConnected(false);

      },

      onStompError: (frame) => {
        console.error('[useMeetingTimer] STOMP error:', frame.headers?.message);
        setIsConnected(false);
      },

      onWebSocketError: (event) => {
        console.error('[useMeetingTimer] WebSocket error:', event);
        setIsConnected(false);
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      if (clientRef.current) {
        clientRef.current.deactivate();
        clientRef.current = null;
      }
      setIsConnected(false);
    };
  }, [meetingId, fetchInitialState, applyServerState]);

  // ── Local interpolation tick (cosmetic smoothness) ───
  useEffect(() => {
    if (interpolationRef.current) {
      clearInterval(interpolationRef.current);
      interpolationRef.current = null;
    }

    if (timerState.status !== 'RUNNING') return;

    interpolationRef.current = setInterval(() => {
      const msSinceServerUpdate = Date.now() - (lastServerTimestampRef.current || Date.now());
      const interpolatedElapsed = lastServerElapsedRef.current + Math.floor(msSinceServerUpdate / 1000);

      setTimerState((prev) => {
        if (prev.status !== 'RUNNING') return prev;
        const newRemaining = Math.max(0, prev.plannedDurationSeconds - interpolatedElapsed);
        return {
          ...prev,
          elapsedSeconds: interpolatedElapsed,
          remainingSeconds: newRemaining,
        };
      });
    }, 1000);

    return () => {
      if (interpolationRef.current) {
        clearInterval(interpolationRef.current);
        interpolationRef.current = null;
      }
    };
  }, [timerState.status]);

  // ── REST command helpers ─────────────────────────────
  const sendCommand = useCallback(
    async (action) => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/meetings/${meetingId}/timer/${action}`,
          { method: 'POST', headers: authHeaders() }
        );
        if (res.ok) {
          const data = await res.json();
          applyServerState(data);
        } else {
          const errText = await res.text();
          console.error(`[useMeetingTimer] ${action} failed:`, errText);
        }
      } catch (err) {
        console.error(`[useMeetingTimer] ${action} error:`, err);
      }
    },
    [meetingId, authHeaders, applyServerState]
  );

  const sendStart = useCallback(() => sendCommand('start'), [sendCommand]);
  const sendPause = useCallback(() => sendCommand('pause'), [sendCommand]);
  const sendResume = useCallback(() => sendCommand('resume'), [sendCommand]);
  const sendEnd = useCallback(() => sendCommand('end'), [sendCommand]);

  // Extend is a special case: we update the planned duration via the meeting PUT
  const sendExtend = useCallback(
    async (minutes) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/meetings/${meetingId}`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({
            plannedDurationMinutes:
              Math.floor((timerState.plannedDurationSeconds || 5400) / 60) + minutes,
          }),
        });
        if (res.ok) {
          // Refetch timer state to get updated plannedDurationSeconds
          await fetchInitialState();
        }
      } catch (err) {
        console.error('[useMeetingTimer] extend error:', err);
      }
    },
    [meetingId, authHeaders, timerState.plannedDurationSeconds, fetchInitialState]
  );

  return {
    timerState,
    isConnected,
    sendStart,
    sendPause,
    sendResume,
    sendEnd,
    sendExtend,
  };
}
