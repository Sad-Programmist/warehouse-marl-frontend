import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getExperimentById } from "../api/experiments";
import { getRunById, getRunsPage } from "../api/runs";
import {
  getRunSimulationMetricsSummary,
  getRunSimulationMetricsTimeSeries,
  getRunSimulationWsUrl,
  pauseRunSimulation,
  playRunSimulation,
  startRunSimulation,
  stepRunSimulation,
} from "../api/runSimulation";

import PageHeader from "../components/layout/PageHeader";
import MetricsLineChart from "../components/MetricsLineChart";
import SectionCard from "../components/ui/SectionCard";
import StatusBadge from "../components/ui/StatusBadge";
import SimulationGrid from "../components/SimulationGrid";
import useSimulationWebSocket from "../hooks/useSimulationWebSocket";

const SUPPORTED_SIMULATION_ALGORITHMS = ["idqn", "qmix", "mappo", "hybrid"];
const DROPDOWN_PAGE_SIZE = 50;

const EMPTY_SUMMARY = {
  current_step: 0,
  active_orders: 0,
  completed_orders: 0,
  collisions_total: 0,
  total_reward: 0,
  num_agents: 0,
  mean_agent_reward: 0,
};

const EMPTY_TIME_SERIES = {
  active_orders: [],
  completed_orders: [],
  collisions_total: [],
  total_reward: [],
  mean_agent_reward: [],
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

function humanizeRunStatus(status) {
  const value = String(status || "").toLowerCase();

  if (value === "created") return "Создан";
  if (value === "queued") return "В очереди";
  if (value === "running") return "Выполняется";
  if (value === "completed") return "Завершен";
  if (value === "failed") return "Ошибка";
  if (value === "stopped") return "Остановлен";

  return status || "—";
}

function humanizeOrderStatus(status) {
  const value = String(status || "").toLowerCase();

  if (value === "pending") return "Ожидает";
  if (value === "assigned") return "Назначен";
  if (value === "picked") return "Подобран";
  if (value === "completed") return "Завершен";

  return status || "—";
}

function humanizeAction(action) {
  const value = String(action || "").toLowerCase();

  if (value === "up") return "Вверх";
  if (value === "down") return "Вниз";
  if (value === "left") return "Влево";
  if (value === "right") return "Вправо";
  if (value === "pick") return "Подобрать";
  if (value === "drop") return "Доставить";
  if (value === "wait") return "Ожидать";

  return action || "—";
}

function formatNamedEntity(prefix, value) {
  if (!value) {
    return "—";
  }

  const rawValue = String(value);
  const match = rawValue.match(/(\d+)$/);

  if (match) {
    return `${prefix} ${match[1]}`;
  }

  return `${prefix} ${rawValue}`;
}

function formatAgentName(value) {
  return formatNamedEntity("Агент", value);
}

function formatOrderName(value) {
  return formatNamedEntity("Заказ", value);
}

function normalizeStepInterval(value) {
  const numberValue = Number(value);

  if (Number.isNaN(numberValue)) {
    return 0.7;
  }

  return Math.min(10, Math.max(0.1, numberValue));
}

function appendMetricPoint(points, point) {
  if (!point || point.x === null || point.x === undefined) {
    return points;
  }

  const lastPoint = points[points.length - 1];

  if (lastPoint && lastPoint.x === point.x) {
    return points.map((item, index) => (index === points.length - 1 ? point : item));
  }

  return [...points, point];
}

async function loadCompletedRunsForDropdown() {
  let page = 1;
  let allRuns = [];

  while (true) {
    const response = await getRunsPage({
      page,
      page_size: DROPDOWN_PAGE_SIZE,
      status: "completed",
    });

    allRuns = [...allRuns, ...(response.items || [])];

    if (!response.pages || page >= response.pages) {
      break;
    }

    page += 1;
  }

  return allRuns;
}

export default function SimulationPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const mapCardRef = useRef(null);

  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState(searchParams.get("runId") || "");
  const [sideCardHeight, setSideCardHeight] = useState(null);

  const [run, setRun] = useState(null);
  const [experiment, setExperiment] = useState(null);
  const [simulationState, setSimulationState] = useState(null);
  const [metricsSummary, setMetricsSummary] = useState(EMPTY_SUMMARY);
  const [metricsTimeSeries, setMetricsTimeSeries] = useState(EMPTY_TIME_SERIES);

  const [stepIntervalSeconds, setStepIntervalSeconds] = useState(0.7);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPreparingSimulation, setIsPreparingSimulation] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState("summary");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const agents = simulationState?.agents || [];
  const activeOrders = simulationState?.active_orders || [];
  const hasSimulation = Boolean(simulationState);

  const completedRuns = useMemo(() => {
    return runs.filter((item) => String(item.status || "").toLowerCase() === "completed");
  }, [runs]);

  const algorithmName = String(
    experiment?.algorithm_name || experiment?.algorithm_config?.name || ""
  ).toLowerCase();

  const canPrepareSimulation = Boolean(
    selectedRunId &&
      run &&
      String(run.status || "").toLowerCase() === "completed" &&
      run.best_checkpoint_path &&
      SUPPORTED_SIMULATION_ALGORITHMS.includes(algorithmName)
  );

  const wsUrl = selectedRunId ? getRunSimulationWsUrl(selectedRunId) : null;

  const handleRunChange = (value) => {
    setSelectedRunId(value);

    if (value) {
      setSearchParams({ runId: value });
    } else {
      setSearchParams({});
    }
  };

  const resetSimulationData = useCallback(() => {
    setSimulationState(null);
    setMetricsSummary(EMPTY_SUMMARY);
    setMetricsTimeSeries(EMPTY_TIME_SERIES);
    setIsPlaying(false);
  }, []);

  const loadRuns = useCallback(async () => {
    try {
      const data = await loadCompletedRunsForDropdown();
      setRuns(data || []);
    } catch (error) {
      console.error(error);
      setMessage("Не удалось загрузить список запусков");
    }
  }, []);

  const prepareSimulation = useCallback(
    async (runId) => {
      try {
        setIsPreparingSimulation(true);
        setMessage("");
        resetSimulationData();

        const state = await startRunSimulation(runId);
        setSimulationState(state);

        const [summary, timeSeries] = await Promise.all([
          getRunSimulationMetricsSummary(runId),
          getRunSimulationMetricsTimeSeries(runId),
        ]);

        setMetricsSummary(summary);
        setMetricsTimeSeries(timeSeries);
        setIsPlaying(false);
      } catch (error) {
        console.error(error);
        resetSimulationData();
        setMessage(error?.response?.data?.detail || "Ошибка подготовки симуляции");
      } finally {
        setIsPreparingSimulation(false);
      }
    },
    [resetSimulationData]
  );

  const loadRunContext = useCallback(async () => {
    if (!selectedRunId) {
      setRun(null);
      setExperiment(null);
      resetSimulationData();
      setMessage("");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const runData = await getRunById(selectedRunId);
      setRun(runData);

      const experimentData = await getExperimentById(runData.experiment_id);
      setExperiment(experimentData);

      const selectedAlgorithmName = String(
        experimentData?.algorithm_name || experimentData?.algorithm_config?.name || ""
      ).toLowerCase();

      const canPrepare = Boolean(
        String(runData.status || "").toLowerCase() === "completed" &&
          runData.best_checkpoint_path &&
          SUPPORTED_SIMULATION_ALGORITHMS.includes(selectedAlgorithmName)
      );

      if (!canPrepare) {
        resetSimulationData();
        setMessage(
          "Для симуляции нужен завершенный запуск IDQN, QMIX, MAPPO или HYBRID с сохраненной контрольной точкой."
        );
        return;
      }

      await prepareSimulation(selectedRunId);
    } catch (error) {
      console.error(error);
      resetSimulationData();
      setMessage(error?.response?.data?.detail || "Не удалось загрузить данные запуска");
    } finally {
      setLoading(false);
    }
  }, [selectedRunId, resetSimulationData, prepareSimulation]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  useEffect(() => {
    loadRunContext();
  }, [loadRunContext]);

  useEffect(() => {
    if (!selectedRunId || !mapCardRef.current) {
      setSideCardHeight(null);
      return undefined;
    }

    const shouldLockSideHeight = () =>
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1281px)").matches;

    const updateSideCardHeight = () => {
      if (!mapCardRef.current || !shouldLockSideHeight()) {
        setSideCardHeight(null);
        return;
      }

      setSideCardHeight(Math.ceil(mapCardRef.current.getBoundingClientRect().height));
    };

    updateSideCardHeight();

    let resizeObserver = null;

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateSideCardHeight);
      resizeObserver.observe(mapCardRef.current);
    }

    window.addEventListener("resize", updateSideCardHeight);

    return () => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      }

      window.removeEventListener("resize", updateSideCardHeight);
    };
  }, [selectedRunId, hasSimulation, isPreparingSimulation, message]);

  const handleSimulationTick = useCallback((state) => {
    setSimulationState(state);
  }, []);

  const handleMetricsUpdate = useCallback((summary) => {
    setMetricsSummary(summary);

    setMetricsTimeSeries((prev) => {
      const step = summary.current_step;

      return {
        active_orders: appendMetricPoint(prev.active_orders, { x: step, y: summary.active_orders }),
        completed_orders: appendMetricPoint(prev.completed_orders, { x: step, y: summary.completed_orders }),
        collisions_total: appendMetricPoint(prev.collisions_total, { x: step, y: summary.collisions_total }),
        total_reward: appendMetricPoint(prev.total_reward, { x: step, y: summary.total_reward }),
        mean_agent_reward: appendMetricPoint(prev.mean_agent_reward, { x: step, y: summary.mean_agent_reward }),
      };
    });
  }, []);

  const handleSimulationStatus = useCallback((status) => {
    setIsPlaying(Boolean(status.is_playing));

    if (status.message && String(status.message).toLowerCase().includes("ошиб")) {
      setMessage(status.message);
    }
  }, []);

  const handleSimulationStarted = useCallback((state) => {
    setSimulationState(state);
    setIsPlaying(false);
  }, []);

  const handleSimulationCleared = useCallback((payload) => {
    resetSimulationData();
    setMessage(payload?.message || "");
  }, [resetSimulationData]);

  useSimulationWebSocket({
    url: wsUrl,
    enabled: Boolean(selectedRunId),
    onSimulationTick: handleSimulationTick,
    onMetricsUpdate: handleMetricsUpdate,
    onSimulationStatus: handleSimulationStatus,
    onSimulationStarted: handleSimulationStarted,
    onSimulationCleared: handleSimulationCleared,
  });

  const handleNextStep = async () => {
    try {
      setLoading(true);
      setMessage("");

      const state = await stepRunSimulation(selectedRunId);
      setSimulationState(state);

      const [summary, timeSeries] = await Promise.all([
        getRunSimulationMetricsSummary(selectedRunId),
        getRunSimulationMetricsTimeSeries(selectedRunId),
      ]);

      setMetricsSummary(summary);
      setMetricsTimeSeries(timeSeries);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Ошибка выполнения шага");
    } finally {
      setLoading(false);
    }
  };

  const handlePlay = async () => {
    try {
      setLoading(true);
      setMessage("");

      await playRunSimulation(selectedRunId, {
        step_interval_seconds: normalizeStepInterval(stepIntervalSeconds),
      });

      setStepIntervalSeconds(normalizeStepInterval(stepIntervalSeconds));
      setIsPlaying(true);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Ошибка запуска воспроизведения");
    } finally {
      setLoading(false);
    }
  };

  const handlePause = async () => {
    try {
      setLoading(true);
      setMessage("");

      await pauseRunSimulation(selectedRunId);
      setIsPlaying(false);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Ошибка паузы");
    } finally {
      setLoading(false);
    }
  };

  const handleRestart = async () => {
    if (!selectedRunId) {
      return;
    }

    await prepareSimulation(selectedRunId);
  };

  const renderTabButton = (tabId, label, count = null) => (
    <button
      className={`simulation-side-tabs__button ${
        activeInfoTab === tabId ? "simulation-side-tabs__button--active" : ""
      }`}
      type="button"
      onClick={() => setActiveInfoTab(tabId)}
    >
      {label}
      {count !== null ? <span>{count}</span> : null}
    </button>
  );

  return (
    <div className="stack-lg simulation-page">
      <PageHeader
        title="Симуляция"
        subtitle="Управление симуляцией обученного запуска на карте склада."
      />

      <section className="simulation-workbench">
        <div className="simulation-topbar">
          <div className="simulation-topbar__header">
            <h2>Выбор запуска</h2>
            <p>
              Выберите обученный запуск. После выбора появятся карта, текущее состояние и графики симуляции.
            </p>
          </div>

          <div className="simulation-topbar__selector">
            <label className="label" htmlFor="simulation-run-select">
              Обученный запуск
            </label>

            <div className="simulation-select-wrapper">
              <select
                id="simulation-run-select"
                className="simulation-select"
                value={selectedRunId}
                onChange={(event) => handleRunChange(event.target.value)}
                disabled={loading || isPreparingSimulation || isPlaying}
              >
                <option value="" disabled>
                  {completedRuns.length === 0
                    ? "Нет завершенных запусков"
                    : "Выберите запуск"}
                </option>

                {completedRuns.map((item) => (
                  <option key={item.id} value={item.id}>
                    Запуск #{item.id}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {selectedRunId ? (
          <>
            <SectionCard title="Выбранный запуск" subtitle="Краткая информация о запуске симуляции">
              <div className="simulation-run-summary">
                <div>
                  <span>Статус запуска</span>
                  <strong>{humanizeRunStatus(run?.status)}</strong>
                </div>

                <div>
                  <span>Эксперимент</span>
                  <strong>
                    {experiment ? (
                      <Link
                        className="simulation-entity-link"
                        to={`/experiments/${experiment.id}?returnTo=${encodeURIComponent(
                          `/simulation?runId=${selectedRunId}`
                        )}&returnLabel=${encodeURIComponent("Назад к симуляции")}`}
                      >
                        {experiment.name}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </strong>
                </div>

                <div>
                  <span>Алгоритм</span>
                  <strong>
                    {algorithmName ? String(algorithmName).toUpperCase() : "—"}
                  </strong>
                </div>
              </div>
            </SectionCard>

            <div className="simulation-map-stage">
              <div className="simulation-map-stage__main">
                <div className="simulation-map-card" ref={mapCardRef}>
                  {message ? (
                    <div className="simulation-status-message">
                      {message}
                    </div>
                  ) : null}

                  <div className="simulation-control-bar">
                    <button
                      className="btn btn--primary"
                      onClick={handlePlay}
                      disabled={loading || isPreparingSimulation || !hasSimulation || isPlaying}
                      type="button"
                    >
                      Воспроизвести
                    </button>

                    <button
                      className="btn"
                      onClick={handleNextStep}
                      disabled={loading || isPreparingSimulation || !hasSimulation || isPlaying}
                      type="button"
                    >
                      Шаг
                    </button>

                    <button
                      className="btn"
                      onClick={handlePause}
                      disabled={loading || isPreparingSimulation || !hasSimulation || !isPlaying}
                      type="button"
                    >
                      Пауза
                    </button>

                    <button
                      className="btn"
                      onClick={handleRestart}
                      disabled={loading || isPreparingSimulation || !canPrepareSimulation}
                      type="button"
                    >
                      Сначала
                    </button>

                    <div className="simulation-control-bar__interval">
                      <label htmlFor="simulation-interval">Интервал, сек.</label>
                      <input
                        id="simulation-interval"
                        className="input"
                        type="number"
                        step="0.1"
                        min="0.1"
                        max="10"
                        value={stepIntervalSeconds}
                        onChange={(event) =>
                          setStepIntervalSeconds(normalizeStepInterval(event.target.value))
                        }
                      />
                    </div>
                  </div>

                  <div className="simulation-map-card__body">
                    {isPreparingSimulation ? (
                      <div className="empty-state">
                        Подготовка симуляции: загружается контрольная точка и начальное состояние карты.
                      </div>
                    ) : hasSimulation ? (
                      <SimulationGrid simulationState={simulationState} />
                    ) : (
                      <div className="empty-state">
                        Симуляция недоступна для выбранного запуска.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <aside className="simulation-map-stage__side">
                <SectionCard
                  title="Текущее состояние"
                  subtitle="Сводка, агенты и активные заказы"
                  style={sideCardHeight ? { height: `${sideCardHeight}px` } : undefined}
                >
                  <div className="simulation-side-tabs">
                    {renderTabButton("summary", "Сводка")}
                    {renderTabButton("agents", "Агенты", agents.length)}
                    {renderTabButton("orders", "Заказы", activeOrders.length)}
                  </div>

                  {activeInfoTab === "summary" && (
                    <div className="simulation-side-panel">
                      <div className="simulation-summary-grid">
                        <div>
                          <span>Шаг</span>
                          <strong>{metricsSummary.current_step}</strong>
                        </div>
                        <div>
                          <span>Завершено заказов</span>
                          <strong>{metricsSummary.completed_orders}</strong>
                        </div>
                        <div>
                          <span>Коллизии</span>
                          <strong>{metricsSummary.collisions_total}</strong>
                        </div>
                        <div>
                          <span>Суммарная награда</span>
                          <strong>{formatMetric(metricsSummary.total_reward)}</strong>
                        </div>
                        <div>
                          <span>Средняя награда агента</span>
                          <strong>{formatMetric(metricsSummary.mean_agent_reward)}</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeInfoTab === "agents" && (
                    <div className="simulation-side-panel">
                      {agents.length === 0 ? (
                        <div className="empty-state">Нет активных агентов.</div>
                      ) : (
                        <div className="simulation-compact-list">
                          {agents.map((agent) => (
                            <div className="simulation-compact-card" key={agent.agent_id}>
                              <div className="simulation-compact-card__header">
                                <div>
                                  <strong>{formatAgentName(agent.agent_id)}</strong>
                                  <span>
                                    ({agent.x}, {agent.y})
                                  </span>
                                </div>

                                <StatusBadge
                                  text={agent.carrying ? "Несет заказ" : "Свободен"}
                                  variant={agent.carrying ? "primary" : "neutral"}
                                />
                              </div>

                              <div className="simulation-compact-card__body">
                                <div>
                                  <span>Заказ</span>
                                  <strong>{formatOrderName(agent.current_order_id)}</strong>
                                </div>
                                <div>
                                  <span>Награда</span>
                                  <strong>{formatMetric(agent.reward_total)}</strong>
                                </div>
                                <div>
                                  <span>Коллизии</span>
                                  <strong>{agent.collisions}</strong>
                                </div>
                                <div>
                                  <span>Действие</span>
                                  <strong>{humanizeAction(agent.last_action)}</strong>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeInfoTab === "orders" && (
                    <div className="simulation-side-panel">
                      {activeOrders.length === 0 ? (
                        <div className="empty-state">Нет активных заказов.</div>
                      ) : (
                        <div className="simulation-compact-list">
                          {activeOrders.map((order) => (
                            <div className="simulation-compact-card" key={order.order_id}>
                              <div className="simulation-compact-card__header">
                                <div>
                                  <strong>{formatOrderName(order.order_id)}</strong>
                                  <span>Активный заказ</span>
                                </div>

                                <StatusBadge
                                  text={humanizeOrderStatus(order.status)}
                                  variant={
                                    order.status === "picked"
                                      ? "primary"
                                      : order.status === "assigned"
                                      ? "warning"
                                      : "neutral"
                                  }
                                />
                              </div>

                              <div className="simulation-compact-card__body">
                                <div>
                                  <span>Забор</span>
                                  <strong>
                                    ({order.pickup_x}, {order.pickup_y})
                                  </strong>
                                </div>
                                <div>
                                  <span>Доставка</span>
                                  <strong>
                                    ({order.dropoff_x}, {order.dropoff_y})
                                  </strong>
                                </div>
                                <div>
                                  <span>Агент</span>
                                  <strong>{formatAgentName(order.assigned_agent_id)}</strong>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </SectionCard>
              </aside>
            </div>
          </>
        ) : null}
      </section>

      {selectedRunId ? (
        <details className="simulation-charts-details">
          <summary>
            <div>
              <h2>Графики симуляции</h2>
              <p>Динамическое изменение показателей.</p>
            </div>

            <span className="simulation-charts-details__button">Раскрыть</span>
          </summary>

          <div className="simulation-charts-grid">
            <MetricsLineChart
              title="Активные заказы"
              data={metricsTimeSeries.active_orders}
              xLabel="Шаг"
              yLabel="Заказы"
              integerMode={true}
              height={320}
            />

            <MetricsLineChart
              title="Завершенные заказы"
              data={metricsTimeSeries.completed_orders}
              xLabel="Шаг"
              yLabel="Заказы"
              integerMode={true}
              height={320}
            />

            <MetricsLineChart
              title="Коллизии"
              data={metricsTimeSeries.collisions_total}
              xLabel="Шаг"
              yLabel="Коллизии"
              integerMode={true}
              height={320}
            />

            <MetricsLineChart
              title="Суммарная награда"
              data={metricsTimeSeries.total_reward}
              xLabel="Шаг"
              yLabel="Награда"
              integerMode={false}
              height={320}
            />

            <MetricsLineChart
              title="Средняя награда агента"
              data={metricsTimeSeries.mean_agent_reward}
              xLabel="Шаг"
              yLabel="Награда"
              integerMode={false}
              height={320}
            />
          </div>
        </details>
      ) : null}
    </div>
  );
}
