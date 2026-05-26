import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { getExperimentById } from "../api/experiments";
import { getMapById } from "../api/maps";
import { getRunById, getRunMetrics } from "../api/runs";
import {
  getTrainingStatus,
  startHybridTraining,
  startIDQNTraining,
  startMAPPOTraining,
  startQMIXTraining,
  stopTraining,
} from "../api/training";

import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/layout/PageHeader";
import MetricsLineChart from "../components/MetricsLineChart";
import JsonBlock from "../components/ui/JsonBlock";
import SectionCard from "../components/ui/SectionCard";

const EMPTY_METRICS = {
  episode_reward: [],
  loss: [],
  epsilon: [],
  completed_orders: [],
  collisions: [],
};

const SUPPORTED_TRAINING_ALGORITHMS = ["idqn", "qmix", "mappo", "hybrid"];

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

function formatDateTime(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function formatDuration(startValue, endValue) {
  if (!startValue) {
    return "—";
  }

  const start = new Date(startValue);
  const end = endValue ? new Date(endValue) : new Date();

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "—";
  }

  const totalSeconds = Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours} ч ${minutes} мин ${seconds} сек`;
  }

  if (minutes > 0) {
    return `${minutes} мин ${seconds} сек`;
  }

  return `${seconds} сек`;
}

function humanizeRunStatus(status) {
  const value = String(status || "").toLowerCase();

  if (value === "created") return "Создан";
  if (value === "queued") return "В очереди";
  if (value === "completed") return "Завершен";
  if (value === "running") return "Выполняется";
  if (value === "failed") return "Ошибка";
  if (value === "stopped") return "Остановлен";

  return status || "—";
}

function getRunStatusSummaryStyle(status) {
  const value = String(status || "").toLowerCase();

  if (value === "running") {
    return {
      background: "#eff6ff",
      borderColor: "#bfdbfe",
    };
  }

  if (value === "completed") {
    return {
      background: "#ecfdf5",
      borderColor: "#bbf7d0",
    };
  }

  if (value === "failed") {
    return {
      background: "#fef2f2",
      borderColor: "#fecaca",
    };
  }

  if (value === "stopped") {
    return {
      background: "#fffbeb",
      borderColor: "#fde68a",
    };
  }

  return null;
}

function getExperimentAlgorithmName(experiment) {
  return experiment?.algorithm_config?.name || experiment?.algorithm_name || null;
}

function SummaryPill({ label, value, hint, style }) {
  return (
    <div className="run-summary-pill" style={style || undefined}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <em>{hint}</em> : null}
    </div>
  );
}

function ReadonlyField({ label, value }) {
  return (
    <div className="run-readonly-field">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function RunDetailsPage() {
  const { runId } = useParams();
  const { isAuthenticated } = useAuth();

  const [run, setRun] = useState(null);
  const [experiment, setExperiment] = useState(null);
  const [map, setMap] = useState(null);
  const [runMetrics, setRunMetrics] = useState(EMPTY_METRICS);
  const [trainingStatus, setTrainingStatus] = useState({
    is_training: false,
    algorithm: null,
    run_id: null,
    current_episode: 0,
    current_step: 0,
    message: "",
  });

  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const experimentAlgorithm = useMemo(() => {
    const algorithmName = getExperimentAlgorithmName(experiment);
    return algorithmName ? String(algorithmName).toLowerCase() : null;
  }, [experiment]);

  const experimentSupportsTraining = useMemo(() => {
    return SUPPORTED_TRAINING_ALGORITHMS.includes(experimentAlgorithm);
  }, [experimentAlgorithm]);

  const summary = run?.summary_json || null;
  const evaluationSummary = run?.summary_json?.evaluation || null;

  const hasDetailedSummary = useMemo(() => {
    const value = run?.summary_json;
    return Boolean(
      value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        Object.keys(value).length > 0
    );
  }, [run]);

  const runIsCompleted = String(run?.status || "").toLowerCase() === "completed";
  const runIsDemo = Boolean(run?.is_demo);
  const currentRunIsTraining =
    trainingStatus.is_training && String(trainingStatus.run_id) === String(runId);
  const canManageTraining = isAuthenticated && !runIsDemo;

  const runStatusSummaryStyle = useMemo(() => {
    return getRunStatusSummaryStyle(run?.status);
  }, [run?.status]);

  const trainingWasStarted = useMemo(() => {
    const status = String(run?.status || "").toLowerCase();

    return Boolean(
      run?.started_at ||
        run?.finished_at ||
        hasDetailedSummary ||
        Number(run?.current_episode || 0) > 0 ||
        Number(run?.current_step || 0) > 0 ||
        ["running", "completed", "failed", "stopped"].includes(status)
    );
  }, [run, hasDetailedSummary]);

  const currentTrainingMessage = currentRunIsTraining ? trainingStatus.message : null;

  const simulationLink = `/simulation?runId=${runId}`;

  const refreshRun = useCallback(
    async (showErrors = true) => {
      try {
        const runData = await getRunById(runId);
        setRun(runData);

        if (!experiment || String(experiment.id) !== String(runData.experiment_id)) {
          const experimentData = await getExperimentById(runData.experiment_id);
          setExperiment(experimentData);

          if (experimentData?.map_id) {
            const mapData = await getMapById(experimentData.map_id);
            setMap(mapData);
          } else {
            setMap(null);
          }
        }
      } catch (error) {
        console.error(error);
        if (showErrors) {
          setMessage(error?.response?.data?.detail || "Не удалось загрузить запуск");
        }
      }
    },
    [runId, experiment]
  );

  const refreshRunMetrics = useCallback(
    async (showErrors = true) => {
      try {
        const metrics = await getRunMetrics(runId);
        setRunMetrics(metrics || EMPTY_METRICS);
      } catch (error) {
        console.error(error);
        if (showErrors) {
          setMessage(error?.response?.data?.detail || "Не удалось загрузить метрики");
        }
      }
    },
    [runId]
  );

  const refreshTrainingStatus = useCallback(
    async (showErrors = true) => {
      try {
        const status = await getTrainingStatus();
        setTrainingStatus(status);
      } catch (error) {
        console.error(error);
        if (showErrors) {
          setMessage(error?.response?.data?.detail || "Не удалось получить статус обучения");
        }
      }
    },
    []
  );

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      await Promise.all([
        refreshRun(false),
        refreshTrainingStatus(false),
        refreshRunMetrics(false),
      ]);
    } catch (error) {
      console.error(error);
      setMessage("Не удалось загрузить данные запуска");
    } finally {
      setLoading(false);
    }
  }, [refreshRun, refreshRunMetrics, refreshTrainingStatus]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (activeTab === "raw" && !hasDetailedSummary) {
      setActiveTab("overview");
    }
  }, [activeTab, hasDetailedSummary]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        await refreshTrainingStatus(false);
        await refreshRun(false);
        await refreshRunMetrics(false);
      } catch (error) {
        console.error(error);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [refreshRun, refreshRunMetrics, refreshTrainingStatus]);

  const handleStartTraining = async () => {
    try {
      setLoading(true);
      setMessage("");

      if (!canManageTraining) {
        setMessage("У вас нет прав на запуск обучения для этого запуска");
        return;
      }

      if (!experimentSupportsTraining) {
        setMessage("Обучение доступно только для алгоритмов IDQN, QMIX, MAPPO и HYBRID");
        return;
      }

      if (experimentAlgorithm === "idqn") {
        await startIDQNTraining(runId);
      } else if (experimentAlgorithm === "qmix") {
        await startQMIXTraining(runId);
      } else if (experimentAlgorithm === "mappo") {
        await startMAPPOTraining(runId);
      } else if (experimentAlgorithm === "hybrid") {
        await startHybridTraining(runId);
      } else {
        setMessage(`Алгоритм ${String(experimentAlgorithm).toUpperCase()} пока не поддерживается`);
        return;
      }

      await refreshTrainingStatus(false);
      await refreshRun(false);
      await refreshRunMetrics(false);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось запустить обучение");
    } finally {
      setLoading(false);
    }
  };

  const handleStopTraining = async () => {
    try {
      setLoading(true);
      setMessage("");

      if (!canManageTraining || !currentRunIsTraining) {
        setMessage("Для этого запуска сейчас нет активного обучения");
        return;
      }

      await stopTraining();
      await refreshTrainingStatus(false);
      await refreshRun(false);

      setMessage("Запрошена остановка обучения");
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось остановить обучение");
    } finally {
      setLoading(false);
    }
  };

  const startButtonLabel = useMemo(() => {
    if (!experimentAlgorithm) return "Запустить обучение";
    return `Запустить обучение ${String(experimentAlgorithm).toUpperCase()}`;
  }, [experimentAlgorithm]);

  const renderTabButton = (tabId, label, disabled = false) => (
    <button
      key={tabId}
      className={`btn ${activeTab === tabId ? "btn--primary" : ""}`}
      onClick={() => {
        if (!disabled) {
          setActiveTab(tabId);
        }
      }}
      disabled={disabled}
      type="button"
    >
      {label}
    </button>
  );

  const renderResultSummary = (data) => {
    if (!data) {
      return <div className="empty-state">Данные пока отсутствуют.</div>;
    }

    return (
      <div className="run-result-summary-grid">
        <SummaryPill
          label="Средняя награда"
          value={formatMetric(data.mean_episode_reward)}
          hint={`Лучшая: ${formatMetric(data.best_episode_reward)}`}
        />

        <SummaryPill
          label="Выполнено заказов"
          value={formatMetric(data.mean_completed_orders)}
          hint={`Лучший эпизод: ${formatMetric(data.best_completed_orders, true)}`}
        />

        <SummaryPill
          label="Коллизии"
          value={formatMetric(data.mean_collisions)}
          hint={`Минимум: ${formatMetric(data.min_collisions, true)}`}
        />
      </div>
    );
  };

  const renderConfigDetails = (title, subtitle, children, defaultOpen = false) => (
    <details className="run-config-details" open={defaultOpen}>
      <summary>
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>

        <span>Раскрыть</span>
      </summary>

      <div className="run-config-details__body">
        {children}
      </div>
    </details>
  );

  const headerActions = (
    <>
      <button
        className="btn btn--primary"
        onClick={handleStartTraining}
        disabled={
          loading ||
          !canManageTraining ||
          !experimentSupportsTraining ||
          trainingStatus.is_training ||
          runIsCompleted
        }
        type="button"
        title={
          !isAuthenticated
            ? "Обучение доступно после входа в систему"
            : runIsDemo
              ? "Демо-запуск нельзя обучать"
              : undefined
        }
      >
        {runIsCompleted ? "Обучение завершено" : startButtonLabel}
      </button>

      <button
        className="btn btn--danger"
        onClick={handleStopTraining}
        disabled={loading || !canManageTraining || !currentRunIsTraining}
        type="button"
      >
        Остановить обучение
      </button>

      {runIsCompleted ? (
        <Link className="btn" to={simulationLink}>
          Открыть симуляцию
        </Link>
      ) : null}
    </>
  );

  return (
    <div className="stack-lg runs-page run-details-page">
      <div className="inline-row">
        <Link to="/runs" className="muted">
          ← Назад к списку запусков
        </Link>
      </div>

      <PageHeader
        title={`Запуск #${runId}`}
        subtitle={
          experiment
            ? `${String(experimentAlgorithm || "—").toUpperCase()} · ${experiment.name} · seed: ${run?.seed ?? "—"}`
            : "Детальная информация о запуске и метриках обучения"
        }
        actions={headerActions}
      />

      {message ? <div className="runs-message">{message}</div> : null}

      {runIsDemo ? (
        <div className="runs-message">
          Это демо-запуск. Его можно просматривать и запускать в симуляции, но нельзя обучать или изменять.
        </div>
      ) : null}

      <div className="run-summary-strip">
        <SummaryPill
          label="Состояние запуска"
          value={humanizeRunStatus(run?.status)}
          style={runStatusSummaryStyle}
        />

        <SummaryPill
          label="Средняя награда"
          value={summary ? formatMetric(summary.mean_episode_reward) : "—"}
          hint={
            summary
              ? `Оценка: ${formatMetric(summary.evaluation?.mean_episode_reward ?? 0)}`
              : "После завершения запуска"
          }
        />

        <SummaryPill
          label="Заказы"
          value={summary ? formatMetric(summary.mean_completed_orders) : "—"}
          hint={
            summary
              ? `Оценка: ${formatMetric(summary.evaluation?.mean_completed_orders ?? 0)}`
              : "После завершения запуска"
          }
        />

        <SummaryPill
          label="Коллизии"
          value={summary ? formatMetric(summary.mean_collisions) : "—"}
          hint={
            summary
              ? `Оценка: ${formatMetric(summary.evaluation?.mean_collisions ?? 0)}`
              : "После завершения запуска"
          }
        />
      </div>

      <div className="run-tabs">
        {renderTabButton("overview", "Обзор")}
        {renderTabButton("charts", "Графики")}
        {renderTabButton("evaluation", "Оценка")}
        {renderTabButton("config", "Параметры")}
        {renderTabButton("raw", "Подробная сводка", !hasDetailedSummary)}
      </div>

      {activeTab === "overview" && (
        <div className="run-details-layout">
          <div className="run-details-main">
            {trainingWasStarted ? (
              <div className="runs-details-card">
                <div className="run-section-heading">
                  <h2>Обучение</h2>
                  <p>Прогресс и время выполнения обучения</p>
                </div>

                {!run ? (
                  <div className="empty-state">Загрузка данных обучения...</div>
                ) : (
                  <div className="run-overview-stack">
                    <div className="run-readonly-grid run-readonly-grid--two">
                      <ReadonlyField
                        label="Текущий эпизод"
                        value={run.current_episode ?? "—"}
                      />
                      <ReadonlyField
                        label="Текущий шаг"
                        value={run.current_step ?? "—"}
                      />
                    </div>

                    <div className="run-readonly-grid">
                      <ReadonlyField
                        label="Время старта"
                        value={formatDateTime(run.started_at)}
                      />
                      <ReadonlyField
                        label="Время завершения"
                        value={formatDateTime(run.finished_at)}
                      />
                      <ReadonlyField
                        label="Длительность обучения"
                        value={formatDuration(run.started_at, run.finished_at)}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="runs-details-card">
                <div className="run-section-heading">
                  <h2>Обучение</h2>
                  <p>Прогресс появится после запуска обучения</p>
                </div>

                <div className="empty-state">Обучение по этому запуску еще не проходило.</div>
              </div>
            )}
          </div>

          <aside className="run-details-side">
            <SectionCard title="Эксперимент" subtitle="Конфигурация, на основе которой создан запуск">
              {!experiment ? (
                <div className="empty-state">Загрузка эксперимента...</div>
              ) : (
                <div className="run-side-stack">
                  <div className="run-readonly-field">
                    <span>Эксперимент</span>
                    <strong>
                      <Link
                        className="runs-entity-link"
                        to={`/experiments/${experiment.id}?returnTo=${encodeURIComponent(
                          `/runs/${runId}`
                        )}&returnLabel=${encodeURIComponent("Назад к запуску")}`}
                      >
                        {experiment.name}
                      </Link>
                    </strong>
                  </div>

                  <div className="run-readonly-field">
                    <span>Карта</span>
                    <strong>
                      <Link
                        className="runs-entity-link"
                        to={`/maps/${experiment.map_id}?returnTo=${encodeURIComponent(
                          `/runs/${runId}`
                        )}&returnLabel=${encodeURIComponent("Назад к запуску")}`}
                      >
                        {map?.name || `Карта #${experiment.map_id}`}
                      </Link>
                    </strong>
                  </div>
                </div>
              )}
            </SectionCard>

            {run?.best_checkpoint_path ? (
              <SectionCard title="Контрольная точка" subtitle="Сохраненный путь к модели">
                <div className="run-checkpoint-path">
                  {run.best_checkpoint_path}
                </div>
              </SectionCard>
            ) : null}
          </aside>
        </div>
      )}

      {activeTab === "charts" && (
        <div className="run-charts-grid">
          <MetricsLineChart
            title="Награда по эпизодам"
            data={runMetrics.episode_reward || []}
            xLabel="Эпизод"
            yLabel="Награда"
            integerMode={false}
            height={320}
          />

          <MetricsLineChart
            title="Ошибка обучения"
            data={runMetrics.loss || []}
            xLabel="Эпизод"
            yLabel="Loss"
            integerMode={false}
            height={320}
          />

          <MetricsLineChart
            title="Завершенные заказы"
            data={runMetrics.completed_orders || []}
            xLabel="Эпизод"
            yLabel="Заказы"
            integerMode={true}
            height={320}
          />

          <MetricsLineChart
            title="Коллизии"
            data={runMetrics.collisions || []}
            xLabel="Эпизод"
            yLabel="Коллизии"
            integerMode={true}
            height={320}
          />

          <MetricsLineChart
            title="Epsilon по эпизодам"
            data={runMetrics.epsilon || []}
            xLabel="Эпизод"
            yLabel="Epsilon"
            integerMode={false}
            height={320}
          />
        </div>
      )}

      {activeTab === "evaluation" && (
        <div className="run-evaluation-grid">
          <div className="runs-details-card">
            <div className="run-section-heading">
              <h2>Результаты обучения</h2>
              <p>Сводка по эпизодам обучения</p>
            </div>

            {summary ? (
              <>
                {renderResultSummary(summary)}

                <div className="run-readonly-grid run-readonly-grid--compact">
                  <ReadonlyField
                    label="Последняя награда"
                    value={formatMetric(summary.last_episode_reward)}
                  />
                  <ReadonlyField
                    label="Лучшая награда"
                    value={formatMetric(summary.best_episode_reward)}
                  />
                  <ReadonlyField
                    label="Последние заказы"
                    value={formatMetric(summary.last_completed_orders, true)}
                  />
                  <ReadonlyField
                    label="Минимум коллизий"
                    value={formatMetric(summary.min_collisions, true)}
                  />
                  <ReadonlyField
                    label="Средняя loss"
                    value={formatMetric(summary.mean_loss)}
                  />
                  <ReadonlyField
                    label="Последняя loss"
                    value={formatMetric(summary.last_loss)}
                  />
                </div>
              </>
            ) : (
              <div className="empty-state">Нет данных обучения.</div>
            )}
          </div>

          <div className="runs-details-card">
            <div className="run-section-heading">
              <h2>Результаты оценки</h2>
              <p>Детерминированная оценка после обучения</p>
            </div>

            {evaluationSummary ? (
              <>
                {renderResultSummary(evaluationSummary)}

                <div className="run-readonly-grid run-readonly-grid--compact">
                  <ReadonlyField
                    label="Эпизодов оценки"
                    value={evaluationSummary.num_eval_episodes_completed ?? "—"}
                  />
                  <ReadonlyField
                    label="Последняя награда"
                    value={formatMetric(evaluationSummary.last_episode_reward)}
                  />
                  <ReadonlyField
                    label="Лучшая награда"
                    value={formatMetric(evaluationSummary.best_episode_reward)}
                  />
                  <ReadonlyField
                    label="Последние заказы"
                    value={formatMetric(evaluationSummary.last_completed_orders, true)}
                  />
                  <ReadonlyField
                    label="Минимум коллизий"
                    value={formatMetric(evaluationSummary.min_collisions, true)}
                  />
                </div>
              </>
            ) : (
              <div className="empty-state">Оценка отсутствует.</div>
            )}
          </div>
        </div>
      )}

      {activeTab === "config" && (
        <div className="run-config-stack">
          {renderConfigDetails(
            "Параметры среды",
            "Конфигурация среды эксперимента",
            <JsonBlock value={experiment?.env_config || {}} />
          )}

          {renderConfigDetails(
            "Параметры алгоритма",
            "Конфигурация алгоритма эксперимента",
            <JsonBlock value={experiment?.algorithm_config || {}} />
          )}

          {renderConfigDetails(
            "Параметры обучения",
            "Конфигурация обучения запуска",
            <JsonBlock value={run?.training_config || {}} />
          )}

          {renderConfigDetails(
            "Параметры оценки",
            "Конфигурация оценки запуска",
            <JsonBlock value={run?.evaluation_config || {}} />
          )}
        </div>
      )}

      {activeTab === "raw" && (
        <div className="runs-details-card">
          <div className="run-section-heading">
            <h2>Подробная сводка</h2>
            <p>Полная JSON-сводка запуска</p>
          </div>

          <JsonBlock value={run?.summary_json || {}} />
        </div>
      )}
    </div>
  );
}