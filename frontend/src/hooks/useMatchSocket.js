import { useEffect, useRef, useState } from 'react';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:4000/ws';

export function useMatchSocket(matchId, onEvent) {
  const [status, setStatus] = useState('connecting');
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    let closed = false;
    let ws;
    let timer;

    const connect = () => {
      if (closed) return;
      setStatus('connecting');
      ws = new WebSocket(`${WS_URL}?matchId=${encodeURIComponent(matchId)}`);

      ws.onopen = () => setStatus('live');
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          handlerRef.current?.(payload);
        } catch {
          // ignore malformed frame
        }
      };
      ws.onclose = () => {
        setStatus('reconnecting');
        if (!closed) timer = setTimeout(connect, 2000);
      };
      ws.onerror = () => ws.close();
    };

    connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [matchId]);

  return status;
}