import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";
import StatusBadge from "../components/ui/StatusBadge";

import { deleteMap, getMapsPage } from "../api/maps";

import { useAuth } from "../auth/AuthContext";
import GuestNotice from "../components/auth/GuestNotice";

const PAGE_SIZE = 6;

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

export default function MapsPage() {
  const { isAuthenticated, authLoading } = useAuth();

  const [maps, setMaps] = useState([]);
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

  const loadMaps = useCallback(
    async ({ requestedPage = page, requestedSearch = searchText } = {}) => {
      try {
        setLoading(true);
        setMessage("");

        const data = await getMapsPage({
          page: requestedPage,
          page_size: PAGE_SIZE,
          search: requestedSearch || undefined,
        });

        setMaps(data.items || []);
        setPagination({
          total: data.total || 0,
          page: data.page || requestedPage,
          page_size: data.page_size || PAGE_SIZE,
          pages: data.pages || 0,
        });
        setPage(data.page || requestedPage);
      } catch (error) {
        console.error(error);
        setMessage("Не удалось загрузить карты");
      } finally {
        setLoading(false);
      }
    },
    [page, searchText]
  );

  useEffect(() => {
    if (!authLoading) {
      loadMaps({ requestedPage: page, requestedSearch: searchText });
    }
  }, [authLoading, isAuthenticated, page, searchText, loadMaps]);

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

  const handleDeleteMap = async (mapId) => {
    const confirmed = window.confirm(
      `Удалить карту #${mapId}? Это действие нельзя отменить.`
    );
  
    if (!confirmed) {
      return;
    }
  
    try {
      setLoading(true);
      setMessage("");
  
      await deleteMap(mapId);
  
      const nextPage = page > 1 && maps.length === 1 ? page - 1 : page;
      await loadMaps({ requestedPage: nextPage, requestedSearch: searchText });
  
      setMessage(`Карта #${mapId} удалена`);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось удалить карту");
    } finally {
      setLoading(false);
    }
  };

  const headerActions = isAuthenticated ? (
    <Link className="btn btn--primary" to="/maps/new">
      Создать карту
    </Link>
  ) : (
    <button
      className="btn btn--primary"
      type="button"
      disabled
      title="Создание карт доступно после регистрации"
    >
      Создать карту
    </button>
  );

  const hasSearch = Boolean(searchText);
  const hasMaps = maps.length > 0;
  const showPagination = pagination.pages > 1;

  return (
    <div className="stack-lg maps-page">
      <PageHeader
        title="Карты склада"
        subtitle="Управление схемами склада для экспериментов и симуляций."
        actions={headerActions}
      />

      <GuestNotice />

      {message ? <div className="maps-message">{message}</div> : null}

      <SectionCard title="Список карт">
        <div className="maps-list-toolbar">
          <form
            className={`maps-list-search-form ${
              searchText ? "maps-list-search-form--with-reset" : ""
            }`}
            onSubmit={handleSearch}
          >
            <div className="maps-list-search">
              <label className="label" htmlFor="maps-search">
                Поиск по названию
              </label>
              <input
                id="maps-search"
                className="input"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Введите название карты"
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

        {!hasMaps ? (
          <div className="empty-state">
            {!hasSearch
              ? "Карты не найдены. Зарегистрированные пользователи могут создавать собственные схемы склада."
              : "По этому запросу карты не найдены."}
          </div>
        ) : (
          <>
            <div className="maps-list-grid">
              {maps.map((item) => (
                <div className="maps-list-card" key={item.id}>
                  <div className="maps-list-card__header">
                    <div>
                      <h3>{item.name}</h3>
                      <p>
                        Карта #{item.id} · {item.width} × {item.height}
                      </p>
                    </div>

                    <StatusBadge
                      text={
                        item.created_at
                          ? formatDateTime(item.created_at)
                          : "Дата не указана"
                      }
                      variant="neutral"
                    />
                  </div>

                  {item.description ? (
                    <p className="maps-list-card__description">{item.description}</p>
                  ) : (
                    <p className="maps-list-card__description muted">
                      Описание не задано.
                    </p>
                  )}

                  <div className="maps-list-card__actions">
                    <Link className="btn btn--primary" to={`/maps/${item.id}`}>
                      Открыть
                    </Link>

                    {isAuthenticated && !item.is_demo ? (
                      <button
                        className="btn btn--danger"
                        type="button"
                        onClick={() => handleDeleteMap(item.id)}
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
              <div className="maps-pagination">
                <div className="maps-pagination__info">
                  Страница {pagination.page} из {pagination.pages} · всего карт: {pagination.total}
                </div>

                <div className="maps-pagination__actions">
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
