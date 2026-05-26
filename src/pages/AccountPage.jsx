import React, { useCallback, useEffect, useMemo, useState } from "react";

import { getAccountSummary, resetAccountData } from "../api/account";

import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";

function formatDate(value) {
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
  }).format(date);
}

function getDisplayName(user) {
  return user?.display_name || "Пользователь";
}

function getUserInitial(user) {
  return String(user?.display_name || user?.email || "П")
    .slice(0, 1)
    .toUpperCase();
}

function getUsagePercent(used, limit) {
  if (!limit || limit <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((used / limit) * 100));
}

function UsageCard({ title, used, limit, hint }) {
  const percent = getUsagePercent(used, limit);

  return (
    <div className="account-usage-card">
      <div className="account-usage-card__header">
        <span>{title}</span>
        <strong>
          {used}/{limit}
        </strong>
      </div>

      <div className="account-usage-card__bar" aria-hidden="true">
        <div
          className="account-usage-card__fill"
          style={{ width: `${percent}%` }}
        />
      </div>

      <p>{hint}</p>
    </div>
  );
}

export default function AccountPage() {
  const { user, logout } = useAuth();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState("");

  const accountUser = summary?.user || user;

  const limits = useMemo(() => {
    return {
      maps: summary?.limits?.maps || { used: 0, limit: 50 },
      experiments: summary?.limits?.experiments || { used: 0, limit: 50 },
      runs: summary?.limits?.runs || { used: 0, limit: 50 },
    };
  }, [summary]);

  const loadSummary = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const data = await getAccountSummary();
      setSummary(data);
    } catch (error) {
      console.error(error);
      setMessage(
        error?.response?.data?.detail ||
          "Не удалось загрузить данные личного кабинета"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleResetData = async () => {
    const confirmed = window.confirm(
      "Удалить все ваши карты, эксперименты, запуски и метрики? Демо-данные и учетная запись останутся."
    );

    if (!confirmed) {
      return;
    }

    try {
      setResetting(true);
      setMessage("");

      const result = await resetAccountData();

      setMessage(
        `Данные удалены: карты — ${result.deleted_maps}, эксперименты — ${result.deleted_experiments}, запуски — ${result.deleted_runs}.`
      );

      await loadSummary();
    } catch (error) {
      console.error(error);
      setMessage(
        error?.response?.data?.detail ||
          "Не удалось удалить пользовательские данные"
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="stack-lg account-page">
      <PageHeader
        title="Личный кабинет"
        subtitle="Управление учетной записью и пользовательскими данными."
      />

      {message ? <div className="account-message">{message}</div> : null}

      <SectionCard>
        <div className="account-profile-card">
          <div className="account-profile-card__avatar">
            {getUserInitial(accountUser)}
          </div>

          <div className="account-profile-card__main">
            <div>
              <span className="account-profile-card__eyebrow">
                Учетная запись
              </span>

              <h2>{getDisplayName(accountUser)}</h2>
              <p>{accountUser?.email || "Электронная почта не указана"}</p>
            </div>
          </div>

          <div className="account-profile-card__details">
            <div>
              <span>Дата регистрации</span>
              <strong>{formatDate(accountUser?.created_at)}</strong>
            </div>

            <div>
              <span>Статус</span>
              <strong>{accountUser?.is_active === false ? "Отключена" : "Активна"}</strong>
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Использование"
        subtitle="Лимиты помогают не перегружать базу данных пользовательскими объектами."
      >
        {loading ? (
          <div className="empty-state">Загружается статистика...</div>
        ) : (
          <div className="account-usage-grid">
            <UsageCard
              title="Карты"
              used={limits.maps.used}
              limit={limits.maps.limit}
              hint="Созданные вами карты склада"
            />

            <UsageCard
              title="Эксперименты"
              used={limits.experiments.used}
              limit={limits.experiments.limit}
              hint="Созданные вами конфигурации обучения"
            />

            <UsageCard
              title="Запуски"
              used={limits.runs.used}
              limit={limits.runs.limit}
              hint="Запуски обучения по экспериментам"
            />
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Удаление данных"
        subtitle="Вы можете удалить все пользовательские объекты и начать работу заново."
      >
        <div className="account-danger-zone">
          <div>
            <h3>Удалить мои данные</h3>
            <p>
              Будут удалены ваши карты, эксперименты, запуски и метрики.
              Демо-данные и сама учетная запись останутся.
            </p>
          </div>

          <button
            className="btn btn--danger"
            type="button"
            onClick={handleResetData}
            disabled={resetting}
          >
            {resetting ? "Удаляются данные..." : "Удалить данные"}
          </button>
        </div>
      </SectionCard>

      <SectionCard
        title="Выход из учетной записи"
        subtitle="Завершение текущей пользовательской сессии."
        actions={
          <button
            className="btn"
            type="button"
            onClick={logout}
          >
            Выйти
          </button>
        }
      />
    </div>
  );
}