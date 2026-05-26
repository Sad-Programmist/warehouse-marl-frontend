import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getExperiments } from "../api/experiments";
import { deleteRun, getRunsPage } from "../api/runs";

import { useAuth } from "../auth/AuthContext";
import GuestNotice from "../components/auth/GuestNotice";

import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";
import StatusBadge from "../components/ui/StatusBadge";

const PAGE_SIZE = 6;
const SELECT_PAGE_SIZE = 50;

const STATUS_OPTIONS = [
  { value: "created", label: "Создан" },
  { value: "queued", label: "В очереди" },
  { value: "running", label: "Выполняется" },
  { value: "completed", label: "Завершен" },
  { value: "failed", label: "Ошибка" },
  { value: "stopped", label: "Остановлен" },
];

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

function getRunStatusVariant(status) {
  const value = String(status || "").toLowerCase();

  if (value === "completed") return "success";
  if (value === "running" || value === "queued") return "primary";
  if (value === "failed") return "danger";
  if (value === "stopped") return "warning";

  return "neutral";
}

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
  }).format(date);
}

function formatRunStart(run) {
  if (!run?.started_at) {
    return "Обучение еще не запускалось";
  }

  return `Дата старта: ${formatDateTime(run.started_at)}`;
}

function getExperimentName(experimentId, experiments) {
  const found = experiments.find((item) => String(item.id) === String(experimentId));
  return found ? found.name : `Эксперимент #${experimentId}`;
}

function getExperimentAlgorithm(experimentId, experiments) {
  const found = experiments.find((item) => String(item.id) === String(experimentId));
  return found?.algorithm_name || found?.algorithm_config?.name || "—";
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getSummaryForCard(run) {
  const summary = run?.summary_json;

  if (!isPlainObject(summary) || Object.keys(summary).length === 0) {
    return null;
  }

  return summary;
}

function hasSummaryMetrics(summary) {
  if (!summary) {
    return false;
  }

  return [
    summary.mean_episode_reward,
    summary.mean_completed_orders,
    summary.mean_collisions,
  ].some((value) => value !== null && value !== undefined && !Number.isNaN(value));
}

function getMetricsMessage(run, isCompleted) {
  const status = String(run?.status || "").toLowerCase();

  if (status === "created") {
    return "Метрики будут доступны после запуска обучения.";
  }

  if (status === "running" || status === "queued") {
    return "Итоговые метрики появятся после завершения обучения.";
  }

  if (status === "failed") {
    return "Итоговые метрики не рассчитаны из-за ошибки обучения.";
  }

  if (status === "stopped") {
    return "Итоговые метрики не рассчитаны: обучение было остановлено до сохранения сводки.";
  }

  if (isCompleted) {
    return "Итоговые метрики не получены.";
  }

  return "Итоговые метрики пока не рассчитаны.";
}

function parseQueryList(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildQueryList(values) {
  return values.map((item) => String(item)).filter(Boolean).join(",");
}

function buildServerListFilter(values) {
  if (values.length === 0) {
    return undefined;
  }

  return buildQueryList(values);
}

function MultiSelectDropdown({ id, label, placeholder, options, value, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleDocumentMouseDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleDocumentMouseDown);

    return () => {
      document.removeEventListener("mousedown", handleDocumentMouseDown);
    };
  }, [isOpen]);

  const selectedOptions = options.filter((option) => value.includes(String(option.value)));
  const buttonText =
    selectedOptions.length === 0
      ? placeholder
      : selectedOptions.length === 1
        ? selectedOptions[0].label
        : `Выбрано: ${selectedOptions.length}`;

  const toggleValue = (nextValue) => {
    const normalizedValue = String(nextValue);

    if (value.includes(normalizedValue)) {
      onChange(value.filter((item) => item !== normalizedValue));
      return;
    }

    onChange([...value, normalizedValue]);
  };

  return (
    <div className="runs-list-filter-field runs-multiselect" ref={rootRef}>
      <label className="label" htmlFor={id}>
        {label}
      </label>

      <button
        id={id}
        className="runs-multiselect__trigger"
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span>{buttonText}</span>
        <span className="runs-multiselect__arrow">▾</span>
      </button>

      {isOpen ? (
        <div className="runs-multiselect__panel" role="listbox" aria-multiselectable="true">
          {options.map((option) => {
            const optionValue = String(option.value);
            const checked = value.includes(optionValue);

            return (
              <label className="runs-multiselect__option" key={optionValue}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleValue(optionValue)}
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default function RunsPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [experiments, setExperiments] = useState([]);
  const [runs, setRuns] = useState([]);

  const [selectedExperimentIds, setSelectedExperimentIds] = useState(
    parseQueryList(searchParams.get("experimentId"))
  );
  const [selectedStatuses, setSelectedStatuses] = useState(
    parseQueryList(searchParams.get("status"))
  );

  const [draftExperimentIds, setDraftExperimentIds] = useState(
    parseQueryList(searchParams.get("experimentId"))
  );
  const [draftStatuses, setDraftStatuses] = useState(
    parseQueryList(searchParams.get("status"))
  );

  const initialPage = Number(searchParams.get("page") || 1);
  const [page, setPage] = useState(Number.isNaN(initialPage) || initialPage < 1 ? 1 : initialPage);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    page_size: PAGE_SIZE,
    pages: 0,
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const experimentOptions = useMemo(
    () =>
      experiments.map((experiment) => ({
        value: String(experiment.id),
        label: `${experiment.name} (#${experiment.id})`,
      })),
    [experiments]
  );

  const loadData = useCallback(
    async ({ requestedPage = page } = {}) => {
      try {
        setLoading(true);
        setMessage("");

        const runParams = {
          page: requestedPage,
          page_size: PAGE_SIZE,
          experiment_id: buildServerListFilter(selectedExperimentIds),
          status: buildServerListFilter(selectedStatuses),
        };

        const [experimentsData, runsData] = await Promise.all([
          getExperiments({ page: 1, page_size: SELECT_PAGE_SIZE }),
          getRunsPage(runParams),
        ]);

        setExperiments(Array.isArray(experimentsData) ? experimentsData : []);
        setRuns(runsData.items || []);
        setPagination({
          total: runsData.total || 0,
          page: runsData.page || requestedPage,
          page_size: runsData.page_size || PAGE_SIZE,
          pages: runsData.pages || 0,
        });
        setPage(runsData.page || requestedPage);
      } catch (error) {
        console.error(error);
        setMessage("Не удалось загрузить запуски");
      } finally {
        setLoading(false);
      }
    },
    [page, selectedExperimentIds, selectedStatuses]
  );

  useEffect(() => {
    loadData({ requestedPage: page });
  }, [loadData, page]);

  const handleApplyFilters = () => {
    setSelectedExperimentIds(draftExperimentIds);
    setSelectedStatuses(draftStatuses);
    setPage(1);

    const nextParams = {};

    if (draftExperimentIds.length > 0) {
      nextParams.experimentId = buildQueryList(draftExperimentIds);
    }

    if (draftStatuses.length > 0) {
      nextParams.status = buildQueryList(draftStatuses);
    }

    setSearchParams(nextParams);
  };

  const handleResetFilters = () => {
    setSelectedExperimentIds([]);
    setSelectedStatuses([]);
    setDraftExperimentIds([]);
    setDraftStatuses([]);
    setPage(1);
    setSearchParams({});
  };

  const handlePageChange = (nextPage) => {
    if (loading || nextPage < 1 || nextPage > pagination.pages || nextPage === page) {
      return;
    }

    setPage(nextPage);

    const nextParams = {};

    if (selectedExperimentIds.length > 0) {
      nextParams.experimentId = buildQueryList(selectedExperimentIds);
    }

    if (selectedStatuses.length > 0) {
      nextParams.status = buildQueryList(selectedStatuses);
    }

    if (nextPage > 1) {
      nextParams.page = String(nextPage);
    }

    setSearchParams(nextParams);
  };

  const handleDeleteRun = async (runId) => {
    const confirmed = window.confirm(
      `Удалить запуск #${runId}? Это действие нельзя отменить.`
    );
  
    if (!confirmed) {
      return;
    }
  
    try {
      setLoading(true);
      setMessage("");
  
      await deleteRun(runId);
  
      const nextPage = page > 1 && runs.length === 1 ? page - 1 : page;
      await loadData({ requestedPage: nextPage });
  
      setMessage(`Запуск #${runId} удален`);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось удалить запуск");
    } finally {
      setLoading(false);
    }
  };

  const createRunLink =
    selectedExperimentIds.length === 1
      ? `/runs/new?experimentId=${selectedExperimentIds[0]}`
      : "/runs/new";

  const activeFiltersCount = selectedExperimentIds.length + selectedStatuses.length;

  const headerActions = isAuthenticated ? (
    <Link className="btn btn--primary" to={createRunLink}>
      Создать запуск
    </Link>
  ) : (
    <button
      className="btn btn--primary"
      type="button"
      disabled
      title="Создание запусков доступно после регистрации"
    >
      Создать запуск
    </button>
  );

  const hasRuns = runs.length > 0;
  const hasFilters = activeFiltersCount > 0;
  const showPagination = pagination.pages > 1;

  return (
    <div className="stack-lg runs-page">
      <PageHeader
        title="Запуски"
        subtitle="Управление запусками обучения и их результатами."
        actions={headerActions}
      />

      <GuestNotice text="Сейчас вы просматриваете демонстрационные запуски. Создание запусков и обучение моделей доступны после регистрации." />

      {message ? <div className="runs-message">{message}</div> : null}

      <SectionCard title="Список запусков">
        <div className="runs-list-toolbar">
          <details className="runs-config-details runs-list-filters-details" open>
            <summary>
              <div>
                <h3>
                  Фильтры
                  {activeFiltersCount > 0 ? (
                    <span className="runs-list-filters-details__counter">
                      {activeFiltersCount}
                    </span>
                  ) : null}
                </h3>
                <p>Отбор запусков по экспериментам и статусам.</p>
              </div>

              <span>Раскрыть</span>
            </summary>

            <div className="runs-config-details__body">
              <div className="runs-list-filters-form">
                <MultiSelectDropdown
                  id="runs-experiment-filter"
                  label="Эксперимент"
                  placeholder="Все эксперименты"
                  options={experimentOptions}
                  value={draftExperimentIds}
                  onChange={setDraftExperimentIds}
                />

                <MultiSelectDropdown
                  id="runs-status-filter"
                  label="Статус"
                  placeholder="Все статусы"
                  options={STATUS_OPTIONS}
                  value={draftStatuses}
                  onChange={setDraftStatuses}
                />

                <button
                  className="btn btn--primary runs-list-filters-form__apply"
                  type="button"
                  onClick={handleApplyFilters}
                  disabled={loading}
                >
                  Применить
                </button>

                <button className="btn" type="button" onClick={handleResetFilters} disabled={loading}>
                  Сбросить
                </button>
              </div>
            </div>
          </details>
        </div>

        {!hasRuns ? (
          <div className="empty-state">
            {!hasFilters
              ? "Запуски не найдены. Зарегистрированные пользователи могут создавать собственные запуски обучения."
              : "По выбранным фильтрам запуски не найдены."}
          </div>
        ) : (
          <>
            <div className="runs-list-grid">
              {runs.map((run) => {
                const summary = getSummaryForCard(run);
                const hasMetrics = hasSummaryMetrics(summary);
                const algorithm = getExperimentAlgorithm(run.experiment_id, experiments);
                const status = String(run.status || "").toLowerCase();
                const isCompleted = status === "completed";
                return (
                  <div className="runs-list-card" key={run.id}>
                    <div className="runs-list-card__header">
                      <div>
                        <h3>Запуск #{run.id}</h3>
                        <p>{getExperimentName(run.experiment_id, experiments)}</p>
                      </div>

                      <div className="runs-list-card__badges">
                        <StatusBadge
                          text={humanizeRunStatus(run.status)}
                          variant={getRunStatusVariant(run.status)}
                        />

                        {isCompleted && run.finished_at ? (
                          <StatusBadge
                            text={formatDateTime(run.finished_at)}
                            variant="neutral"
                          />
                        ) : null}
                      </div>
                    </div>

                    <div className="runs-list-card__compact-meta">
                      <span>
                        Алгоритм: <strong>{String(algorithm).toUpperCase()}</strong>
                      </span>
                      <span>
                        Начальное значение генератора: <strong>{run.seed ?? "—"}</strong>
                      </span>
                      <span>
                        Эпизод: <strong>{run.current_episode ?? "—"}</strong>
                      </span>
                      {run.is_demo ? (
                        <span>
                          Тип: <strong>демонстрационный</strong>
                        </span>
                      ) : null}
                    </div>

                    {hasMetrics ? (
                      <div className="runs-list-card__metrics">
                        <span>
                          Награда <strong>{formatMetric(summary.mean_episode_reward)}</strong>
                        </span>
                        <span>
                          Заказы <strong>{formatMetric(summary.mean_completed_orders)}</strong>
                        </span>
                        <span>
                          Столкновения <strong>{formatMetric(summary.mean_collisions)}</strong>
                        </span>
                      </div>
                    ) : (
                      <p className="runs-list-card__description muted">
                        {getMetricsMessage(run, isCompleted)}
                      </p>
                    )}

                    <div className="runs-list-card__dates">
                      <span>{formatRunStart(run)}</span>
                    </div>

                    <div className="runs-list-card__actions">
                      <Link className="btn btn--primary" to={`/runs/${run.id}`}>
                        Открыть
                      </Link>

                      {isCompleted ? (
                        <Link className="btn" to={`/simulation?runId=${run.id}`}>
                          Симуляция
                        </Link>
                      ) : null}

                      {isAuthenticated && !run.is_demo ? (
                        <button
                          className="btn btn--danger"
                          type="button"
                          onClick={() => handleDeleteRun(run.id)}
                          disabled={loading}
                        >
                          Удалить
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {showPagination ? (
              <div className="runs-pagination">
                <div className="runs-pagination__info">
                  Страница {pagination.page} из {pagination.pages} · всего запусков: {pagination.total}
                </div>

                <div className="runs-pagination__actions">
                  <button
                    className="btn"
                    type="button"
                    onClick={() => handlePageChange(page - 1)}
                    disabled={loading || page <= 1}
                  >
                    Назад
                  </button>

                  <button
                    className="btn"
                    type="button"
                    onClick={() => handlePageChange(page + 1)}
                    disabled={loading || page >= pagination.pages}
                  >
                    Вперед
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </SectionCard>
    </div>
  );
}
