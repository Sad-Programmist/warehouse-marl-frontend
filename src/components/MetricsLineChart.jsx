import React, { useMemo } from "react";
import SectionCard from "./ui/SectionCard";

const TITLE_ALIASES = {
  "Выполненные заказы": "Завершенные заказы",
  "Столкновения": "Коллизии",
  "Epsilon по эпизодам": "Параметр ε",
};

const Y_LABEL_BY_TITLE = {
  "Награда по эпизодам": "Награда, баллы",
  "Ошибка обучения": "Ошибка обучения, значение",
  "Завершенные заказы": "Кол-во завершенных заказов, шт",
  "Коллизии": "Кол-во столкновений, шт",
  "Параметр ε": "ε, значение",
  "Активные заказы": "Кол-во активных заказов, шт",
  "Суммарная награда": "Награда, баллы",
  "Средняя награда агента": "Награда агента, баллы",
};

const X_LABEL_ALIASES = {
  "Эпизод": "Эпизод, №",
  "Шаг": "Шаг, №",
};

const Y_LABEL_ALIASES = {
  "Заказы": "Кол-во заказов, шт",
  "Коллизии": "Кол-во столкновений, шт",
  "Столкновения": "Кол-во столкновений, шт",
  "Награда": "Награда, баллы",
  "Ошибка": "Ошибка обучения, значение",
  "Loss": "Ошибка обучения, значение",
  "Epsilon": "ε, значение",
  "ε": "ε, значение",
  "Значение": "Значение",
};

function normalizeTitle(title) {
  return TITLE_ALIASES[title] || title;
}

function normalizeXLabel(label) {
  return X_LABEL_ALIASES[label] || label;
}

function normalizeYLabel(label, title) {
  const normalizedTitle = normalizeTitle(title);

  return Y_LABEL_BY_TITLE[normalizedTitle] || Y_LABEL_ALIASES[label] || label;
}

function formatNumber(value, integerMode = false) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }

  if (integerMode) {
    return String(Math.round(value));
  }

  if (typeof value !== "number") {
    return String(value);
  }

  const absValue = Math.abs(value);

  if (absValue >= 1000) return value.toFixed(0);
  if (absValue >= 100) return value.toFixed(1);
  if (absValue >= 10) return value.toFixed(2);
  if (absValue >= 1) return value.toFixed(3);

  return value.toFixed(4);
}

function buildTicks(minValue, maxValue, count = 5) {
  if (minValue === maxValue) {
    return [minValue];
  }

  const ticks = [];
  const step = (maxValue - minValue) / (count - 1);

  for (let i = 0; i < count; i += 1) {
    ticks.push(minValue + step * i);
  }

  return ticks;
}

export default function MetricsLineChart({
  title,
  data = [],
  xLabel = "Эпизод",
  yLabel = "Значение",
  integerMode = false,
  height = 320,
}) {
  const displayTitle = normalizeTitle(title);
  const displayXLabel = normalizeXLabel(xLabel);
  const displayYLabel = normalizeYLabel(yLabel, title);

  const chart = useMemo(() => {
    if (!data || data.length === 0) {
      return null;
    }

    const normalized = data
      .filter((item) => item && typeof item.x === "number" && typeof item.y === "number")
      .map((item) => ({
        x: item.x,
        y: item.y,
      }));

    if (normalized.length === 0) {
      return null;
    }

    const valuesX = normalized.map((item) => item.x);
    const valuesY = normalized.map((item) => item.y);

    const minX = Math.min(...valuesX);
    const maxX = Math.max(...valuesX);
    let minY = Math.min(...valuesY);
    let maxY = Math.max(...valuesY);

    if (minY === maxY) {
      const offset = minY === 0 ? 1 : Math.abs(minY) * 0.1;
      minY -= offset;
      maxY += offset;
    }

    const stats = {
      minY: Math.min(...valuesY),
      maxY: Math.max(...valuesY),
      lastY: valuesY[valuesY.length - 1],
      firstX: valuesX[0],
      lastX: valuesX[valuesX.length - 1],
      count: normalized.length,
    };

    return {
      points: normalized,
      minX,
      maxX,
      minY,
      maxY,
      stats,
    };
  }, [data]);

  if (!chart) {
    return (
      <SectionCard title={displayTitle} subtitle="График метрики">
        <div className="muted">Нет данных для отображения.</div>
      </SectionCard>
    );
  }

  const svgWidth = 560;
  const svgHeight = height;
  const leftPad = 92;
  const rightPad = 24;
  const topPad = 18;
  const bottomPad = 62;

  const plotWidth = svgWidth - leftPad - rightPad;
  const plotHeight = svgHeight - topPad - bottomPad;

  const toSvgX = (x) => {
    if (chart.maxX === chart.minX) {
      return leftPad + plotWidth / 2;
    }
    return leftPad + ((x - chart.minX) / (chart.maxX - chart.minX)) * plotWidth;
  };

  const toSvgY = (y) => {
    return topPad + (1 - (y - chart.minY) / (chart.maxY - chart.minY)) * plotHeight;
  };

  const pathD = chart.points
    .map((point, index) => {
      const x = toSvgX(point.x);
      const y = toSvgY(point.y);
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");

  const yTicks = buildTicks(chart.minY, chart.maxY, 5);
  const xTicks = buildTicks(chart.minX, chart.maxX, 6);

  return (
    <SectionCard
      title={displayTitle}
      subtitle={`${displayXLabel.toLowerCase()} ${chart.stats.firstX}–${chart.stats.lastX}`}
    >
      <div className="inline-row" style={{ marginBottom: 12 }}>
        <span className="muted"><strong>min:</strong> {formatNumber(chart.stats.minY, integerMode)}</span>
        <span className="muted"><strong>max:</strong> {formatNumber(chart.stats.maxY, integerMode)}</span>
        <span className="muted"><strong>последнее:</strong> {formatNumber(chart.stats.lastY, integerMode)}</span>
        <span className="muted"><strong>точек:</strong> {chart.stats.count}</span>
      </div>

      <div style={{ overflowX: "auto" }}>
        <svg width={svgWidth} height={svgHeight} style={{ overflow: "visible" }}>
          <rect
            x={leftPad}
            y={topPad}
            width={plotWidth}
            height={plotHeight}
            fill="#fafafa"
            stroke="#d0d7e2"
            rx="10"
          />

          {yTicks.map((tick, index) => {
            const y = toSvgY(tick);
            return (
              <g key={`y-${index}`}>
                <line
                  x1={leftPad}
                  y1={y}
                  x2={leftPad + plotWidth}
                  y2={y}
                  stroke="#e7edf5"
                  strokeDasharray="4 4"
                />
                <text
                  x={leftPad - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="12"
                  fill="#6b7280"
                >
                  {formatNumber(tick, integerMode)}
                </text>
              </g>
            );
          })}

          {xTicks.map((tick, index) => {
            const x = toSvgX(tick);
            return (
              <g key={`x-${index}`}>
                <line
                  x1={x}
                  y1={topPad}
                  x2={x}
                  y2={topPad + plotHeight}
                  stroke="#f0f4f8"
                />
                <text
                  x={x}
                  y={topPad + plotHeight + 22}
                  textAnchor="middle"
                  fontSize="12"
                  fill="#6b7280"
                >
                  {formatNumber(tick, true)}
                </text>
              </g>
            );
          })}

          <line
            x1={leftPad}
            y1={topPad + plotHeight}
            x2={leftPad + plotWidth}
            y2={topPad + plotHeight}
            stroke="#94a3b8"
          />
          <line
            x1={leftPad}
            y1={topPad}
            x2={leftPad}
            y2={topPad + plotHeight}
            stroke="#94a3b8"
          />

          <path
            d={pathD}
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {chart.points.length > 0 && (() => {
            const lastPoint = chart.points[chart.points.length - 1];
            const cx = toSvgX(lastPoint.x);
            const cy = toSvgY(lastPoint.y);

            const label = formatNumber(lastPoint.y, integerMode);
            const approxWidth = Math.max(36, label.length * 7 + 10);
            const rectX = cx - approxWidth - 14;
            const rectY = cy - 26;

            return (
              <>
                <circle cx={cx} cy={cy} r="4.5" fill="#dc2626" />

                <rect
                  x={rectX}
                  y={rectY}
                  width={approxWidth}
                  height={20}
                  rx={6}
                  fill="#ffffff"
                  stroke="#d1d5db"
                />

                <text
                  x={rectX + approxWidth / 2}
                  y={rectY + 14}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="600"
                  fill="#111827"
                >
                  {label}
                </text>
              </>
            );
          })()}

          <text
            x={leftPad + plotWidth / 2}
            y={svgHeight - 12}
            textAnchor="middle"
            fontSize="13"
            fill="#334155"
          >
            {displayXLabel}
          </text>

          <text
            x={18}
            y={topPad + plotHeight / 2}
            textAnchor="middle"
            fontSize="13"
            fill="#334155"
            transform={`rotate(-90 18 ${topPad + plotHeight / 2})`}
          >
            {displayYLabel}
          </text>
        </svg>
      </div>
    </SectionCard>
  );
}
