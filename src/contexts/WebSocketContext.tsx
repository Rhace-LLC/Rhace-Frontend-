import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { sendRealtime, subscribe as subscribeShared } from '@/realtime/client';
import { useRealtimeConnected } from '@/realtime/hooks';

type SocketEvent = string;
type SocketPayload = unknown;

interface WebSocketContextValue {
  connected: boolean;
  sendMessage: (type: SocketEvent, payload: SocketPayload) => void;
  subscribe: (type: SocketEvent, handler: (payload: SocketPayload) => void) => void;
  unsubscribe: (type: SocketEvent) => void;
}

const WebSocketContext = createContext<WebSocketContextValue | null>(null);

export const useWebSocket = (): WebSocketContextValue => {
  const ctx = useContext(WebSocketContext);
  if (!ctx) throw new Error('useWebSocket must be used within a WebSocketProvider');
  return ctx;
};

/**
 * Compatibility layer for the admin screens. It rides on the app's single
 * shared socket (see `src/realtime`), which only connects while something is
 * subscribed, so public pages no longer open a socket at all.
 */
export const WebSocketProvider = ({ children }: { url?: string; children: ReactNode }) => {
  const connected = useRealtimeConnected();
  const active = useRef(new Map<string, () => void>());

  useEffect(() => {
    const map = active.current;
    return () => {
      map.forEach((off) => off());
      map.clear();
    };
  }, []);

  const sendMessage = useCallback((type: SocketEvent, payload: SocketPayload) => {
    sendRealtime(type, payload);
  }, []);

  const subscribe = useCallback((type: SocketEvent, handler: (payload: SocketPayload) => void) => {
    active.current.get(type)?.(); // one handler per event, like before
    active.current.set(type, subscribeShared([type], (payload) => handler(payload)));
  }, []);

  const unsubscribe = useCallback((type: SocketEvent) => {
    active.current.get(type)?.();
    active.current.delete(type);
  }, []);

  const value = useMemo(
    () => ({ connected, sendMessage, subscribe, unsubscribe }),
    [connected, sendMessage, subscribe, unsubscribe]
  );

  return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
};
