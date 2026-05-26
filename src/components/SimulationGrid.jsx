import React from "react";

const CELL_LABELS = {
  empty: "Пустая клетка",
  shelf: "Стеллаж",
  blocked: "Препятствие",
  packing_station: "Станция упаковки",
  spawn: "Точка старта",
};

function getBaseCellType(x, y, mapData) {
  if (!mapData) return "empty";

  const spawn = (mapData.spawn_points || []).find((point) => point.x === x && point.y === y);
  if (spawn) return "spawn";

  const packing = (mapData.packing_stations || []).find((point) => point.x === x && point.y === y);
  if (packing) return "packing_station";

  const cell = (mapData.cells || []).find((item) => item.x === x && item.y === y);
  if (cell) return cell.type;

  return "empty";
}

function getCellLabel(type) {
  return CELL_LABELS[type] || CELL_LABELS.empty;
}

function getOrderMarkers(x, y, activeOrders) {
  const markers = [];

  (activeOrders || []).forEach((order) => {
    if (order.status === "completed") {
      return;
    }

    if (order.pickup_x === x && order.pickup_y === y && order.status !== "picked") {
      markers.push({ type: "pickup", orderId: order.order_id });
    }

    if (order.dropoff_x === x && order.dropoff_y === y) {
      markers.push({ type: "dropoff", orderId: order.order_id });
    }
  });

  return markers;
}

function getAgentLabel(agentId) {
  return String(agentId || "").replace("agent_", "");
}

export default function SimulationGrid({ simulationState }) {
  if (!simulationState || !simulationState.map) {
    return <div className="empty-state">Нет данных симуляции.</div>;
  }

  const { map, agents, active_orders } = simulationState;
  const width = map.width;
  const height = map.height;

  const cells = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const baseType = getBaseCellType(x, y, map);
      const agent = (agents || []).find((item) => item.x === x && item.y === y);
      const markers = getOrderMarkers(x, y, active_orders);

      cells.push(
        <div
          key={`${x}-${y}`}
          className={`simulation-grid__cell simulation-grid__cell--${baseType}`}
          title={`${getCellLabel(baseType)}: строка ${y + 1}, столбец ${x + 1}`}
        >
          {markers.some((marker) => marker.type === "pickup") ? (
            <span
              className="simulation-grid__marker simulation-grid__marker--pickup"
              title="Точка забора заказа"
            />
          ) : null}

          {markers.some((marker) => marker.type === "dropoff") ? (
            <span
              className="simulation-grid__marker simulation-grid__marker--dropoff"
              title="Точка доставки заказа"
            />
          ) : null}

          {agent ? (
            <span
              className={`simulation-grid__agent ${
                agent.carrying ? "simulation-grid__agent--carrying" : ""
              }`}
              title={`${agent.agent_id}: строка ${agent.y + 1}, столбец ${agent.x + 1}`}
            >
              {getAgentLabel(agent.agent_id)}
            </span>
          ) : null}
        </div>
      );
    }
  }

  return (
    <div className="simulation-grid-shell">
      <div className="simulation-grid-scroll">
        <div
          className="simulation-grid"
          style={{ "--simulation-grid-columns": width }}
        >
          {cells}
        </div>
      </div>

      <div className="simulation-grid-legend">
        <span className="simulation-grid-legend__item">
          <span className="simulation-grid-legend__box simulation-grid-legend__box--spawn" />
          Точка старта
        </span>
        <span className="simulation-grid-legend__item">
          <span className="simulation-grid-legend__box simulation-grid-legend__box--packing" />
          Станция упаковки
        </span>
        <span className="simulation-grid-legend__item">
          <span className="simulation-grid-legend__box simulation-grid-legend__box--shelf" />
          Стеллаж
        </span>
        <span className="simulation-grid-legend__item">
          <span className="simulation-grid-legend__dot simulation-grid-legend__dot--pickup" />
          Забор
        </span>
        <span className="simulation-grid-legend__item">
          <span className="simulation-grid-legend__dot simulation-grid-legend__dot--dropoff" />
          Доставка
        </span>
        <span className="simulation-grid-legend__item">
          <span className="simulation-grid-legend__agent" />
          Агент
        </span>
      </div>
    </div>
  );
}
