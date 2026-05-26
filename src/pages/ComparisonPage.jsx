import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { compareRuns, getRunsPage } from "../api/runs";
import PageHeader from "../components/layout/PageHeader";
import ComparisonLineChart from "../components/ComparisonLineChart";
import SectionCard from "../components/ui/SectionCard";

const MIN_COMPARE_RUNS = 2;
const DROPDOWN_PAGE_SIZE = 50;

const METRIC_ROWS = [
  {
    key: "episodes_completed",
    label: "Завершено эпизодов",
    getValue: (item) => item.summary?.episodes_completed,
    integerMode: true,
  },
  {
    key: "mean_episode_reward",
    label: "Средняя награда",
    getValue: (item) => item.summary?.mean_episode_reward,
  },
  {
    key: "last_episode_reward",
    label: "Последняя награда",
    getValue: (item) => item.summary?.last_episode_reward,
  },
  {
    key: "best_episode_reward",
    label: "Максимальная награда",
    getValue: (item) => item.summary?.best_episode_reward,
  },
  {
    key: "mean_completed_orders",
    label: "Среднее число выполненных заказов",
    getValue: (item) => item.summary?.mean_completed_orders,
  },
  {
    key: "last_completed_orders",
    label: "Последнее число выполненных заказов",
    getValue: (item) => item.summary?.last_completed_orders,
    integerMode: true,
  },
  {
    key: "best_completed_orders",
    label: "Максимум выполненных заказов",
    getValue: (item) => item.summary?.best_completed_orders,
    integerMode: true,
  },
  {
    key: "mean_collisions",
    label: "Среднее число столкновений",
    getValue: (item) => item.summary?.mean_collisions,
  },
  {
    key: "last_collisions",
    label: "Последнее число столкновений",
    getValue: (item) => item.summary?.last_collisions,
    integerMode: true,
  },
  {
    key: "min_collisions",
    label: "Минимум столкновений",
    getValue: (item) => item.summary?.min_collisions,
    integerMode: true,
  },
  {
    key: "mean_loss",
    label: "Средняя ошибка обучения",
    getValue: (item) => item.summary?.mean_loss,
  },
  {
    key: "last_loss",
    label: "Последняя ошибка обучения",
    getValue: (item) => item.summary?.last_loss,
  },
  {
    key: "final_epsilon",
    label: "Финальное значение ε",
    getValue: (item) => item.summary?.final_epsilon,
  },
];

const METRIC_DIRECTIONS = {
  mean_episode_reward: "max",
  best_episode_reward: "max",
  last_episode_reward: "max",

  mean_completed_orders: "max",
  best_completed_orders: "max",
  last_completed_orders: "max",

  mean_collisions: "min",
  min_collisions: "min",
  last_collisions: "min",

  mean_loss: "min",
  last_loss: "min",
};

function formatMetric(value, integerMode = false) {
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

function getRunId(run) {
  return run?.id ?? run?.run_id;
}

function humanizeStatus(status) {
  const value = String(status || "").toLowerCase();

  if (value === "created") return "Создан";
  if (value === "queued") return "В очереди";
  if (value === "running") return "Выполняется";
  if (value === "completed") return "Завершен";
  if (value === "failed") return "Ошибка";
  if (value === "stopped") return "Остановлен";

  return status || "—";
}

function getRunOptionLabel(run) {
  const runId = getRunId(run);
  const parts = [`Запуск #${runId}`];

  if (run.status) {
    parts.push(humanizeStatus(run.status));
  }

  return parts.join(" · ");
}

function getSelectedRunIds(values) {
  return values
    .map((value) => Number(value))
    .filter((value) => !Number.isNaN(value))
    .filter((value, index, array) => array.indexOf(value) === index);
}

function normalizeSelectedRunIds(runIds) {
  const values = runIds.map((runId) => String(runId));

  while (values.length < MIN_COMPARE_RUNS) {
    values.push("");
  }

  return values;
}

function buildSeries(items, metricName) {
  return items.map((item) => ({
    label: `Запуск #${item.run_id}`,
    data: item.metrics?.[metricName] || [],
  }));
}

function getComparableNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function getBestRunIdsForMetric(comparisonItems, metricRow) {
  const direction = METRIC_DIRECTIONS[metricRow.key];

  if (!direction) {
    return new Set();
  }

  const values = comparisonItems
    .map((item) => ({
      runId: item.run_id,
      value: getComparableNumber(metricRow.getValue(item)),
    }))
    .filter((item) => item.value !== null);

  if (values.length < 2) {
    return new Set();
  }

  const bestValue =
    direction === "min"
      ? Math.min(...values.map((item) => item.value))
      : Math.max(...values.map((item) => item.value));

  const bestItems = values.filter((item) => item.value === bestValue);

  if (bestItems.length !== 1) {
    return new Set();
  }

  return new Set(bestItems.map((item) => String(item.runId)));
}

async function loadAllRunsForDropdown(params = {}) {
  let page = 1;
  let allRuns = [];

  while (true) {
    const response = await getRunsPage({
      ...params,
      page,
      page_size: DROPDOWN_PAGE_SIZE,
    });

    allRuns = [...allRuns, ...(response.items || [])];

    if (!response.pages || page >= response.pages) {
      break;
    }

    page += 1;
  }

  return allRuns;
}

export default function ComparisonPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [runs, setRuns] = useState([]);
  const [selectedRunIds, setSelectedRunIds] = useState(["", ""]);
  const [items, setItems] = useState([]);

  const [runsLoading, setRunsLoading] = useState(false);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [message, setMessage] = useState("");

  const selectedUniqueRunIds = useMemo(
    () => getSelectedRunIds(selectedRunIds),
    [selectedRunIds]
  );

  const availableRuns = useMemo(
    () =>
      runs.filter(
        (run) => String(run.status || "").toLowerCase() === "completed"
      ),
    [runs]
  );

  const canCompare = useMemo(() => {
    const allFieldsSelected = selectedRunIds.every((runId) => Boolean(runId));
    return allFieldsSelected && selectedUniqueRunIds.length >= MIN_COMPARE_RUNS;
  }, [selectedRunIds, selectedUniqueRunIds]);

  const getRunIdsFromUrl = () => {
    const value = searchParams.get("runIds") || "";

    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => Number(item))
      .filter((item) => !Number.isNaN(item));
  };

  const loadRuns = async () => {
    try {
      setRunsLoading(true);

      const response = await loadAllRunsForDropdown();
      setRuns(response || []);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось загрузить список запусков");
    } finally {
      setRunsLoading(false);
    }
  };

  const loadComparison = async (runIds) => {
    try {
      setComparisonLoading(true);
      setMessage("");

      const uniqueRunIds = getSelectedRunIds(runIds);

      if (uniqueRunIds.length < MIN_COMPARE_RUNS) {
        setItems([]);
        setMessage("Для сравнения выберите минимум два разных запуска");
        return;
      }

      const response = await compareRuns(uniqueRunIds);
      setItems(response.items || []);
    } catch (error) {
      console.error(error);
      setItems([]);
      setMessage(error?.response?.data?.detail || "Не удалось загрузить сравнение");
    } finally {
      setComparisonLoading(false);
    }
  };

  useEffect(() => {
    loadRuns();
  }, []);

  useEffect(() => {
    const runIdsFromUrl = getRunIdsFromUrl();

    if (runIdsFromUrl.length > 0) {
      setSelectedRunIds(normalizeSelectedRunIds(runIdsFromUrl));
    }

    if (runIdsFromUrl.length >= MIN_COMPARE_RUNS) {
      loadComparison(runIdsFromUrl);
    }
  }, [searchParams]);

  const handleSelectRun = (index, value) => {
    setSelectedRunIds((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item))
    );
  };

  const handleAddRunField = () => {
    setSelectedRunIds((current) => [...current, ""]);
  };

  const handleRemoveRunField = (index) => {
    setSelectedRunIds((current) => {
      const next = current.filter((_, itemIndex) => itemIndex !== index);
      return next.length < MIN_COMPARE_RUNS ? normalizeSelectedRunIds(next) : next;
    });
  };

  const handleCompare = () => {
    if (!canCompare) {
      setItems([]);
      setMessage("Выберите запуск во всех выпадающих списках");
      return;
    }

    navigate(`/comparison?runIds=${selectedUniqueRunIds.join(",")}`);
  };

  const handleReset = () => {
    setSelectedRunIds(["", ""]);
    setItems([]);
    setMessage("");
    navigate("/comparison");
  };

  const isRunAlreadySelected = (runId, currentIndex) => {
    return selectedRunIds.some(
      (selectedRunId, index) =>
        index !== currentIndex && Number(selectedRunId) === Number(runId)
    );
  };

  const hasComparison = items.length > 0;

  const headerActions = (
    <Link className="btn" to="/runs">
      К списку запусков
    </Link>
  );

  return (
    <div className="stack-lg comparison-page">
      <PageHeader
        title="Сравнение запусков"
        subtitle="Сравнение показателей и метрик выбранных запусков."
        actions={headerActions}
      />

      <SectionCard
        title="Выбор запусков"
        subtitle="Выберите минимум два запуска, затем выполните сравнение."
      >
        <div className="comparison-selector">
          {selectedRunIds.map((selectedRunId, index) => (
            <div className="comparison-selector__row" key={`run-select-${index}`}>
              <div className="comparison-selector__field">
                <label className="label" htmlFor={`run-select-${index}`}>
                  Запуск {index + 1}
                </label>

                <div className="comparison-select-wrapper">
                  <select
                    id={`run-select-${index}`}
                    className="comparison-select"
                    value={selectedRunId}
                    onChange={(event) => handleSelectRun(index, event.target.value)}
                    disabled={runsLoading}
                  >
                    <option value="" disabled>
                      {runsLoading ? "Загрузка запусков..." : "Выберите запуск"}
                    </option>

                    {availableRuns.map((run) => {
                      const runId = getRunId(run);
                      const disabled = isRunAlreadySelected(runId, index);

                      return (
                        <option key={runId} value={runId} disabled={disabled}>
                          {getRunOptionLabel(run)}
                        </option>
                      );
                    })}
                  </select>

                  <span className="comparison-select-wrapper__arrow">⌄</span>
                </div>
              </div>

              {selectedRunIds.length > MIN_COMPARE_RUNS && (
                <button
                  className="btn btn--danger comparison-selector__remove"
                  type="button"
                  onClick={() => handleRemoveRunField(index)}
                >
                  Убрать
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="comparison-actions">
          <button
            className="btn comparison-actions__add"
            type="button"
            onClick={handleAddRunField}
            aria-label="Добавить запуск"
            title="Добавить запуск"
          >
            +
          </button>

          <button
            className="btn btn--primary"
            type="button"
            onClick={handleCompare}
            disabled={comparisonLoading || !canCompare}
          >
            {comparisonLoading ? "Сравнивается..." : "Сравнить"}
          </button>

          <button className="btn" type="button" onClick={handleReset}>
            Сбросить
          </button>
        </div>

        {message ? <div className="comparison-message">{message}</div> : null}
      </SectionCard>

      {hasComparison && (
        <>
          <SectionCard
            title="Сводная таблица"
            subtitle="Показатели расположены строками, а выбранные запуски — колонками."
          >
            <div className="comparison-matrix-wrapper">
              <div
                className="comparison-matrix"
                style={{ "--comparison-run-count": items.length }}
              >
                <div className="comparison-matrix__cell comparison-matrix__cell--head comparison-matrix__cell--metric">
                  Показатель
                </div>

                {items.map((item) => (
                  <div
                    className="comparison-matrix__cell comparison-matrix__cell--head"
                    key={`head-${item.run_id}`}
                  >
                    <div className="comparison-matrix__run-title">
                      Запуск #{item.run_id}
                    </div>
                    <div className="comparison-matrix__run-subtitle">
                      {String(item.algorithm_name || "—").toUpperCase()}
                      {" · "}
                      {humanizeStatus(item.status)}
                    </div>
                  </div>
                ))}

                <div className="comparison-matrix__cell comparison-matrix__cell--metric">
                  Эксперимент
                </div>
                {items.map((item) => (
                  <div className="comparison-matrix__cell" key={`experiment-${item.run_id}`}>
                    {item.experiment_name || `#${item.experiment_id}`}
                  </div>
                ))}

                <div className="comparison-matrix__cell comparison-matrix__cell--metric">
                  Seed
                </div>
                {items.map((item) => (
                  <div className="comparison-matrix__cell" key={`seed-${item.run_id}`}>
                    {formatMetric(item.seed, true)}
                  </div>
                ))}

                {METRIC_ROWS.map((metric) => {
                  const bestRunIds = getBestRunIdsForMetric(items, metric);

                  return (
                    <React.Fragment key={metric.key}>
                      <div className="comparison-matrix__cell comparison-matrix__cell--metric">
                        {metric.label}
                      </div>

                      {items.map((item) => {
                        const isBest = bestRunIds.has(String(item.run_id));
                        const value = metric.getValue(item);

                        return (
                          <div
                            className={`comparison-matrix__cell ${
                              isBest ? "comparison-matrix__cell--best" : ""
                            }`}
                            key={`${metric.key}-${item.run_id}`}
                          >
                            {formatMetric(value, metric.integerMode)}
                          </div>
                        );
                      })}
                    </React.Fragment>
                  );
                })}

                <div className="comparison-matrix__cell comparison-matrix__cell--metric">
                  Подробности
                </div>
                {items.map((item) => (
                  <div className="comparison-matrix__cell" key={`details-${item.run_id}`}>
                    <Link className="btn comparison-matrix__link" to={`/runs/${item.run_id}`}>
                      Открыть запуск
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </SectionCard>

          <div className="comparison-chart-grid">
            <ComparisonLineChart
              title="Награда по эпизодам"
              series={buildSeries(items, "episode_reward")}
              xLabel="Эпизод"
              yLabel="Награда"
              height={320}
            />

            <ComparisonLineChart
              title="Ошибка обучения"
              series={buildSeries(items, "loss")}
              xLabel="Эпизод"
              yLabel="Ошибка"
              height={320}
            />

            <ComparisonLineChart
              title="Выполненные заказы"
              series={buildSeries(items, "completed_orders")}
              xLabel="Эпизод"
              yLabel="Заказы"
              integerMode
              height={320}
            />

            <ComparisonLineChart
              title="Столкновения"
              series={buildSeries(items, "collisions")}
              xLabel="Эпизод"
              yLabel="Столкновения"
              integerMode
              height={320}
            />

            <ComparisonLineChart
              title="Параметр ε"
              series={buildSeries(items, "epsilon")}
              xLabel="Эпизод"
              yLabel="ε"
              height={320}
            />
          </div>
        </>
      )}
    </div>
  );
}
