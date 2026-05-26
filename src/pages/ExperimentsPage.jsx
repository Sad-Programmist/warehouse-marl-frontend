import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { deleteExperiment, getExperimentsPage } from "../api/experiments";
import { getMaps } from "../api/maps";
import { getRunsPage } from "../api/runs";

import { useAuth } from "../auth/AuthContext";
import GuestNotice from "../components/auth/GuestNotice";

import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";
import StatusBadge from "../components/ui/StatusBadge";

const PAGE_SIZE = 6;
const SELECT_PAGE_SIZE = 50;

function formatDateTime(value) {
  if (!value) {
    return "Дата не указана";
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

function mapIdToName(mapId, maps) {
  const found = maps.find((item) => String(item.id) === String(mapId));
  return found ? found.name : `Карта #${mapId}`;
}

export default function ExperimentsPage() {
  const { isAuthenticated } = useAuth();

  const [maps, setMaps] = useState([]);
  const [experiments, setExperiments] = useState([]);
  const [runCountsByExperimentId, setRunCountsByExperimentId] = useState({});

  const [searchInput, setSearchInput] = useState("");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    page_size: PAGE_SIZE,
    pages: 0,
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const loadData = useCallback(
    async ({ requestedPage = page, requestedSearch = searchText } = {}) => {
      try {
        setLoading(true);
        setMessage("");

        const [mapsData, experimentsData] = await Promise.all([
          getMaps({ page: 1, page_size: SELECT_PAGE_SIZE }),
          getExperimentsPage({
            page: requestedPage,
            page_size: PAGE_SIZE,
            search: requestedSearch || undefined,
          }),
        ]);

        const nextExperiments = experimentsData.items || [];

        setMaps(Array.isArray(mapsData) ? mapsData : []);
        setExperiments(nextExperiments);
        setPagination({
          total: experimentsData.total || 0,
          page: experimentsData.page || requestedPage,
          page_size: experimentsData.page_size || PAGE_SIZE,
          pages: experimentsData.pages || 0,
        });
        setPage(experimentsData.page || requestedPage);

        const countEntries = await Promise.all(
          nextExperiments.map(async (experiment) => {
            try {
              const runsData = await getRunsPage({
                page: 1,
                page_size: 1,
                experiment_id: experiment.id,
              });

              return [String(experiment.id), runsData.total || 0];
            } catch (error) {
              console.error(error);
              return [String(experiment.id), 0];
            }
          })
        );

        setRunCountsByExperimentId(Object.fromEntries(countEntries));
      } catch (error) {
        console.error(error);
        setMessage("Не удалось загрузить эксперименты");
      } finally {
        setLoading(false);
      }
    },
    [page, searchText]
  );

  useEffect(() => {
    loadData({ requestedPage: page, requestedSearch: searchText });
  }, [loadData, page, searchText]);

  const handleSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearchText(searchInput.trim());
  };

  const handleResetSearch = () => {
    setSearchInput("");
    setSearchText("");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (loading || nextPage < 1 || nextPage > pagination.pages || nextPage === page) {
      return;
    }

    setPage(nextPage);
  };

  const handleDelete = async (experimentId) => {
    const confirmed = window.confirm(
      `Удалить эксперимент #${experimentId}? Это действие нельзя отменить.`
    );
  
    if (!confirmed) {
      return;
    }
  
    try {
      setLoading(true);
      setMessage("");
  
      await deleteExperiment(experimentId);
  
      const nextPage = page > 1 && experiments.length === 1 ? page - 1 : page;
      await loadData({ requestedPage: nextPage, requestedSearch: searchText });
  
      setMessage(`Эксперимент #${experimentId} удален`);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось удалить эксперимент");
    } finally {
      setLoading(false);
    }
  };

  const getExperimentRunsCount = (experimentId) => {
    return runCountsByExperimentId[String(experimentId)] || 0;
  };

  const headerActions = isAuthenticated ? (
    <Link className="btn btn--primary" to="/experiments/new">
      Создать эксперимент
    </Link>
  ) : (
    <button
      className="btn btn--primary"
      type="button"
      disabled
      title="Создание экспериментов доступно после регистрации"
    >
      Создать эксперимент
    </button>
  );

  const hasSearch = Boolean(searchText);
  const hasExperiments = experiments.length > 0;
  const showPagination = pagination.pages > 1;

  return (
    <div className="stack-lg experiments-page">
      <PageHeader
        title="Эксперименты"
        subtitle="Управление конфигурациями обучения для складских сценариев."
        actions={headerActions}
      />

      <GuestNotice text="Сейчас вы просматриваете демонстрационные эксперименты. Создание и изменение экспериментов доступны после регистрации." />

      {message ? <div className="experiments-message">{message}</div> : null}

      <SectionCard title="Список экспериментов">
        <div className="experiments-list-toolbar">
          <form
            className={`experiments-list-search-form ${
              searchText ? "experiments-list-search-form--with-reset" : ""
            }`}
            onSubmit={handleSearch}
          >
            <div className="experiments-list-search">
              <label className="label" htmlFor="experiments-search">
                Поиск по названию
              </label>
              <input
                id="experiments-search"
                className="input"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Введите название эксперимента"
              />
            </div>

            <button className="btn btn--primary" type="submit" disabled={loading}>
              Найти
            </button>

            {searchText ? (
              <button
                className="btn"
                type="button"
                onClick={handleResetSearch}
                disabled={loading}
              >
                Сбросить
              </button>
            ) : null}
          </form>
        </div>

        {!hasExperiments ? (
          <div className="empty-state">
            {!hasSearch
              ? "Эксперименты не найдены. Зарегистрированные пользователи могут создавать собственные конфигурации обучения."
              : "По этому запросу эксперименты не найдены."}
          </div>
        ) : (
          <>
            <div className="experiments-list-grid">
              {experiments.map((experiment) => (
                <div className="experiments-list-card" key={experiment.id}>
                  <div className="experiments-list-card__header">
                    <div>
                      <h3>{experiment.name}</h3>
                      <p>Эксперимент #{experiment.id}</p>
                    </div>

                    <StatusBadge
                      text={
                        experiment.created_at
                          ? formatDateTime(experiment.created_at)
                          : "Дата не указана"
                      }
                      variant="neutral"
                    />
                  </div>

                  {experiment.description ? (
                    <p className="experiments-list-card__description">
                      {experiment.description}
                    </p>
                  ) : (
                    <p className="experiments-list-card__description muted">
                      Описание не задано.
                    </p>
                  )}

                  <div className="experiments-list-card__compact-meta">
                    <span>
                      Алгоритм:{" "}
                      <strong>
                        {String(experiment.algorithm_name || "—").toUpperCase()}
                      </strong>
                    </span>
                    <span>
                      Карта: <strong>{mapIdToName(experiment.map_id, maps)}</strong>
                    </span>
                    {experiment.is_demo ? (
                      <span>
                        Тип: <strong>демонстрационный</strong>
                      </span>
                    ) : null}
                  </div>

                  <div className="experiments-list-card__actions">
                    <Link
                      className="btn btn--primary"
                      to={`/experiments/${experiment.id}`}
                    >
                      Открыть
                    </Link>

                    <Link className="btn" to={`/runs?experimentId=${experiment.id}`}>
                      Запуски ({getExperimentRunsCount(experiment.id)})
                    </Link>

                    {isAuthenticated && !experiment.is_demo ? (
                      <button
                        className="btn btn--danger"
                        type="button"
                        onClick={() => handleDelete(experiment.id)}
                        disabled={loading}
                      >
                        Удалить
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {showPagination ? (
              <div className="experiments-pagination">
                <div className="experiments-pagination__info">
                  Страница {pagination.page} из {pagination.pages} · всего экспериментов: {pagination.total}
                </div>

                <div className="experiments-pagination__actions">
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
