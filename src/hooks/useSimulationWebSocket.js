import { useEffect, useRef } from "react";

export default function useSimulationWebSocket({
  url,
  enabled = true,
  onSimulationTick,
  onMetricsUpdate,
  onSimulationStatus,
  onSimulationStarted,
  onSimulationCleared,
}) {
  const socketRef = useRef(null);

  useEffect(() => {
    if (!enabled || !url) return undefined;

    const ws = new WebSocket(url);
    socketRef.current = ws;

    ws.onopen = () => {
      console.log("Simulation WebSocket connected");
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);

        switch (payload.event) {
          case "simulation_tick":
            if (onSimulationTick) onSimulationTick(payload.data);
            break;
          case "metrics_update":
            if (onMetricsUpdate) onMetricsUpdate(payload.data);
            break;
          case "simulation_status":
            if (onSimulationStatus) onSimulationStatus(payload.data);
            break;
          case "simulation_started":
            if (onSimulationStarted) onSimulationStarted(payload.data);
            break;
          case "simulation_cleared":
            if (onSimulationCleared) onSimulationCleared(payload.data);
            break;
          default:
            break;
        }
      } catch (error) {
        console.error("WebSocket parse error:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("Simulation WebSocket error:", error);
    };

    ws.onclose = () => {
      console.log("Simulation WebSocket disconnected");
    };

    return () => {
      if (socketRef.current === ws) {
        socketRef.current = null;
      }

      if (
        ws.readyState === WebSocket.OPEN ||
        ws.readyState === WebSocket.CONNECTING
      ) {
        ws.close();
      }
    };
  }, [
    url,
    enabled,
    onSimulationTick,
    onMetricsUpdate,
    onSimulationStatus,
    onSimulationStarted,
    onSimulationCleared,
  ]);

  return socketRef;
}