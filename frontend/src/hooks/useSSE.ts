import { useEffect, useRef, useCallback, useState } from 'react';
import { SSE_STREAM_URL } from '../api/client';

export interface SSEEvent {
  type: string;
  storyId: number;
  payload: any;
  timestamp: string;
}

export type SSEConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'offline';

interface UseSSEOptions {
  enabled?: boolean;
  onStatusChange?: (status: SSEConnectionStatus) => void;
}

/**
 * SSE 实时推送 Hook — 支持连接状态追踪与指数退避重连
 *
 * 优化点:
 * 1. 暴露连接状态供 UI 展示指示器
 * 2. 指数退避重连 (1s → 2s → 4s → 8s → max 30s)
 * 3. 离线检测 (navigator.onLine)
 * 4. Last-Event-ID 续传支持
 */
export function useSSE(
  onEvent: (event: SSEEvent) => void,
  enabled = true,
  options?: UseSSEOptions
) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempts = useRef(0);
  const lastEventIdRef = useRef<string | null>(null);
  const callbackRef = useRef(onEvent);
  const statusCallbackRef = useRef(options?.onStatusChange);
  callbackRef.current = onEvent;
  statusCallbackRef.current = options?.onStatusChange;

  const [status, setStatus] = useState<SSEConnectionStatus>('connecting');

  const updateStatus = useCallback((s: SSEConnectionStatus) => {
    setStatus(s);
    statusCallbackRef.current?.(s);
  }, []);

  const connect = useCallback(() => {
    if (!enabled) return;

    // 离线检测
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      updateStatus('offline');
      return;
    }

    updateStatus('connecting');

    // Build URL with token or legacy headers (EventSource doesn't support custom headers)
    const token = localStorage.getItem('abm_token');
    const role = localStorage.getItem('abm_role') || 'human';
    const user = localStorage.getItem('abm_user') || 'admin-developer';
    const params = new URLSearchParams();
    if (token) params.set('token', token);
    params.set('role', role);
    params.set('user', user);
    if (lastEventIdRef.current) params.set('lastEventId', lastEventIdRef.current);
    const url = `${SSE_STREAM_URL}?${params.toString()}`;

    const es = new EventSource(url);
    eventSourceRef.current = es;

    const eventTypes = ['story.created', 'story.status_changed', 'story.reviewed', 'execution.logged', 'story.updated'];

    eventTypes.forEach((type) => {
      es.addEventListener(type, (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data) as SSEEvent;
          // 记录 lastEventId 用于断线续传
          if (e.lastEventId) lastEventIdRef.current = e.lastEventId;
          callbackRef.current(data);
        } catch {
          // 忽略解析错误
        }
      });
    });

    // 心跳事件
    es.addEventListener('heartbeat', () => {
      // 收到心跳说明连接正常
      if (reconnectAttempts.current > 0) {
        reconnectAttempts.current = 0;
      }
    });

    es.onopen = () => {
      reconnectAttempts.current = 0;
      updateStatus('connected');
    };

    es.onerror = () => {
      es.close();
      eventSourceRef.current = null;
      updateStatus('disconnected');

      // 离线时不重连,等 online 事件
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        updateStatus('offline');
        return;
      }

      // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
      const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
      reconnectAttempts.current++;
      reconnectTimeoutRef.current = setTimeout(connect, delay);
    };
  }, [enabled, updateStatus]);

  useEffect(() => {
    connect();

    // 监听浏览器在线/离线事件
    const handleOnline = () => {
      updateStatus('connecting');
      connect();
    };
    const handleOffline = () => {
      updateStatus('offline');
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      eventSourceRef.current?.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [connect, updateStatus]);

  return { eventSourceRef, status };
}
