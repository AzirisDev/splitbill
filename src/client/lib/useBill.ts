import { useCallback, useEffect, useRef, useState } from "react";
import type { Bill, ClientMessage, ServerMessage } from "../../shared/types.ts";

export type ConnState = "connecting" | "live" | "offline";

/**
 * Subscribes to a bill over WebSocket. The server pushes the full bill on every change.
 * Reconnects with backoff and on tab focus (phones kill sockets in the background).
 */
export function useBill(id: string, onMessage?: (msg: ServerMessage) => void) {
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;
  const [bill, setBill] = useState<Bill | null>(null);
  const [conn, setConn] = useState<ConnState>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      if (stopped) return;
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${proto}//${location.host}/api/bills/${id}/ws`);
      wsRef.current = ws;
      setConn("connecting");

      ws.onopen = () => {
        retry = 0;
        setConn("live");
      };
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data) as ServerMessage;
        onMessageRef.current?.(msg);
        if (msg.type === "state") setBill(msg.bill);
        else if (msg.type === "error") {
          setError(msg.message);
          setTimeout(() => setError(null), 4000);
        }
      };
      ws.onclose = async () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (stopped) return;
        setConn("offline");
        // A failed upgrade looks like a close; check whether the bill exists at all.
        const res = await fetch(`/api/bills/${id}`).catch(() => null);
        if (res?.status === 404) {
          setNotFound(true);
          return;
        }
        const delay = Math.min(10_000, 500 * 2 ** retry++);
        timer = setTimeout(connect, delay);
      };
    };

    const onVisible = () => {
      if (document.visibilityState === "visible" && !wsRef.current) {
        clearTimeout(timer);
        retry = 0;
        connect();
      }
    };

    connect();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      wsRef.current?.close();
    };
  }, [id]);

  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }, []);

  return { bill, setBill, conn, error, notFound, send };
}
