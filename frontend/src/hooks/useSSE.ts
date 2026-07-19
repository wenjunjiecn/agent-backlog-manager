import { useEffect, useRef, useCallback } from 'react';
import { SSE_STREAM_URL } from '../api/client';

interface SSEEvent {
  type: string;
  storyId: number;
  payload: any;
  timestamp: string;
}

export function useSSE(onEvent: (event: SSEEvent) => void, enabled = true) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempts = useRef(0);
  const callbackRef = useRef(onEvent);
  callbackRef.current = onEvent;

  const connect = useCallback(() => {
    if (!enabled) return;

    // Build URL with token or legacy headers (EventSource doesn't support custom headers)
    const token = localStorage.getItem('abm_token');
    const role = localStorage.getItem('abm_role') || 'human';
    const user = localStorage.getItem('abm_user') || 'admin-developer';
    const params = new URLSearchParams();
    if (token) params.set('token', token);
    params.set('role', role);
    params.set('user', user);
    const url = `${SSE_STREAM_URL}?${params.toString()}`;

    const es = new EventSource(url);
    eventSourceRef.current = es;

    const eventTypes = ['story.created', 'story.status_changed', 'story.reviewed', 'execution.logged', 'story.updated'];

    eventTypes.forEach((type) => {
      es.addEventListener(type, (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data) as SSEEvent;
          callbackRef.current(data);
        } catch {}
      });
    });

    es.onopen = () => {
      reconnectAttempts.current = 0;
    };

    es.onerror = () => {
      es.close();
      eventSourceRef.current = null;
      // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
      reconnectAttempts.current++;
      reconnectTimeoutRef.current = setTimeout(connect, delay);
    };
  }, [enabled]);

  useEffect(() => {
    connect();
    return () => {
      eventSourceRef.current?.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, [connect]);

  return eventSourceRef;
}
