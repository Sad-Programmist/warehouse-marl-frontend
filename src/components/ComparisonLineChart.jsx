import React, { useMemo } from "react";
import SectionCard from "./ui/SectionCard";

const SERIES_COLORS = [
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#4b5563",
  "#db2777",
];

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

function getAllPoints(seriesList) {
  return seriesList.flatMap((series) => series.data || []);
}

export default function ComparisonLineChart({
  title,
  series = [],
  xLabel = "Эпизод",
  yLabel = "Значение",
  integerMode = false,
  height = 320,
}) {
  const displayTitle = normalizeTitle(title);
  const displayXLabel = normalizeXLabel(xLabel);
  const displayYLabel = normalizeYLabel(yLabel, title);

  const chart = useMemo(() => {
    const normalizedSeries = series
      .map((item, index) => ({
        label: item.label,
        color: SERIES_COLORS[index % SERIES_COLORS.length],
        data: (item.data || [])
          .filter((point) => point && typeof point.x === "number" && typeof point.y === "number")
          .map((point) => ({
            x: point.x,
            y: point.y,
          })),
      }))
      .filter((item) => item.data.length > 0);

    const allPoints = getAllPoints(normalizedSeries);

    if (allPoints.length === 0) {
      return null;
    }

    const valuesX = allPoints.map((point) => point.x);
    const valuesY = allPoints.map((point) => point.y);

    const minX = Math.min(...valuesX);
    const maxX = Math.max(...valuesX);

    let minY = Math.min(...valuesY);
    let maxY = Math.max(...valuesY);

    if (minY === maxY) {
      const offset = minY === 0 ? 1 : Math.abs(minY) * 0.1;
      minY -= offset;
      maxY += offset;
    }

    return {
      series: normalizedSeries,
      minX,
      maxX,
      minY,
      maxY,
      stats: {
        minY: Math.min(...valuesY),
        maxY: Math.max(...valuesY),
        firstX: minX,
        lastX: maxX,
        count: allPoints.length,
      },
    };
  }, [series]);

  if (!chart) {
    return (
      <SectionCard title={displayTitle} subtitle="График метрики">
        <div className="muted">Нет данных для отображения.</div>
      </SectionCard>
    );
  }

  const svgWidth = 760;
  const svgHeight = height;
  const leftPad = 92;
  const rightPad = 28;
  const topPad = 20;
  const bottomPad = 64;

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

  const yTicks = buildTicks(chart.minY, chart.maxY, 5);
  const xTicks = buildTicks(chart.minX, chart.maxX, 6);

  const buildPath = (data) =>
    data
      .map((point, index) => {
        const x = toSvgX(point.x);
        const y = toSvgY(point.y);
        return `${index === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ");

  return (
    <SectionCard
      title={displayTitle}
      subtitle={`${displayXLabel.toLowerCase()} ${chart.stats.firstX}–${chart.stats.lastX}`}
    >
      <div className="comparison-chart-stats">
        <span className="muted">
          <strong>min:</strong> {formatNumber(chart.stats.minY, integerMode)}
        </span>
        <span className="muted">
          <strong>max:</strong> {formatNumber(chart.stats.maxY, integerMode)}
        </span>
        <span className="muted">
          <strong>точек:</strong> {chart.stats.count}
        </span>
      </div>

      <div className="comparison-chart-scroll">
        <svg
          className="comparison-chart-svg"
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        >
          <rect
            className="comparison-chart-svg__plot"
            x={leftPad}
            y={topPad}
            width={plotWidth}
            height={plotHeight}
            rx="10"
          />

          {yTicks.map((tick, index) => {
            const y = toSvgY(tick);

            return (
              <g key={`y-${index}`}>
                <line
                  className="comparison-chart-svg__grid-line comparison-chart-svg__grid-line--y"
                  x1={leftPad}
                  y1={y}
                  x2={leftPad + plotWidth}
                  y2={y}
                />
                <text
                  className="comparison-chart-svg__tick"
                  x={leftPad - 10}
                  y={y + 4}
                  textAnchor="end"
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
                  className="comparison-chart-svg__grid-line comparison-chart-svg__grid-line--x"
                  x1={x}
                  y1={topPad}
                  x2={x}
                  y2={topPad + plotHeight}
                />
                <text
                  className="comparison-chart-svg__tick"
                  x={x}
                  y={topPad + plotHeight + 24}
                  textAnchor="middle"
                >
                  {formatNumber(tick, true)}
                </text>
              </g>
            );
          })}

          <line
            className="comparison-chart-svg__axis"
            x1={leftPad}
            y1={topPad + plotHeight}
            x2={leftPad + plotWidth}
            y2={topPad + plotHeight}
          />
          <line
            className="comparison-chart-svg__axis"
            x1={leftPad}
            y1={topPad}
            x2={leftPad}
            y2={topPad + plotHeight}
          />

          {chart.series.map((item) => (
            <path
              key={item.label}
              className="comparison-chart-svg__line"
              d={buildPath(item.data)}
              stroke={item.color}
            />
          ))}

          {chart.series.map((item) => {
            const lastPoint = item.data[item.data.length - 1];

            if (!lastPoint) {
              return null;
            }

            return (
              <circle
                key={`${item.label}-last-point`}
                className="comparison-chart-svg__last-point"
                cx={toSvgX(lastPoint.x)}
                cy={toSvgY(lastPoint.y)}
                r="4.4"
                fill={item.color}
              />
            );
          })}

          <text
            className="comparison-chart-svg__axis-label"
            x={leftPad + plotWidth / 2}
            y={svgHeight - 14}
            textAnchor="middle"
          >
            {displayXLabel}
          </text>

          <text
            className="comparison-chart-svg__axis-label"
            x={18}
            y={topPad + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 18 ${topPad + plotHeight / 2})`}
          >
            {displayYLabel}
          </text>
        </svg>
      </div>

      <div className="comparison-chart-legend">
        {chart.series.map((item) => (
          <span className="comparison-chart-legend__item" key={item.label}>
            <span
              className="comparison-chart-legend__marker"
              style={{ backgroundColor: item.color }}
            />
            {item.label}
          </span>
        ))}
      </div>
    </SectionCard>
  );
}
