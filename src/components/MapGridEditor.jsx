import React from "react";

const CELL_SIZE = 32;

const CELL_LABELS = {
  empty: "Пустая клетка",
  shelf: "Стеллаж",
  blocked: "Препятствие",
  packing_station: "Станция упаковки",
  spawn: "Точка старта",
};

function getCellBackground(cellType) {
  const CELL_COLORS = {
    empty: "#ffffff",
    shelf: "#2563eb",
    blocked: "#475569",
    packing_station: "#10b981",
    spawn: "#f59e0b",
  };

  return CELL_COLORS[cellType] || CELL_COLORS.empty;
}

function getCellLabel(cellType) {
  return CELL_LABELS[cellType] || CELL_LABELS.empty;
}

export default function MapGridEditor({
  width,
  height,
  cells,
  spawnPoints,
  packingStations,
  selectedTool,
  onCellClick,
}) {
  const cellMap = new Map(cells.map((cell) => [`${cell.x}-${cell.y}`, cell.type]));
  const spawnMap = new Set(spawnPoints.map((point) => `${point.x}-${point.y}`));
  const packingMap = new Set(packingStations.map((point) => `${point.x}-${point.y}`));

  const rows = [];

  for (let y = 0; y < height; y += 1) {
    const row = [];

    for (let x = 0; x < width; x += 1) {
      let type = "empty";
      const key = `${x}-${y}`;

      if (spawnMap.has(key)) {
        type = "spawn";
      } else if (packingMap.has(key)) {
        type = "packing_station";
      } else if (cellMap.has(key)) {
        type = cellMap.get(key);
      }

      const label = `${getCellLabel(type)}: строка ${y + 1}, столбец ${x + 1}`;

      row.push(
        <div
          key={key}
          role="button"
          tabIndex={0}
          onClick={() => onCellClick(x, y, selectedTool)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onCellClick(x, y, selectedTool);
            }
          }}
          title={label}
          aria-label={label}
          style={{
            width: CELL_SIZE,
            height: CELL_SIZE,
            border: "1px solid #d0d0d0",
            backgroundColor: getCellBackground(type),
            cursor: "pointer",
            boxSizing: "border-box",
          }}
        />
      );
    }

    rows.push(
      <div key={y} style={{ display: "flex" }}>
        {row}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "inline-block",
        border: "1px solid #999",
        backgroundColor: "#f8f8f8",
      }}
    >
      {rows}
    </div>
  );
}