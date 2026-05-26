import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";

import { useAuth } from "../../auth/AuthContext";

const navItems = [
  { to: "/maps", label: "Карты", icon: "/icons/maps.png" },
  { to: "/experiments", label: "Эксперименты", icon: "/icons/experiments.png" },
  { to: "/runs", label: "Запуски", icon: "/icons/runs.png" },
  { to: "/comparison", label: "Сравнение", icon: "/icons/comparison.png" },
  { to: "/simulation", label: "Симуляция", icon: "/icons/simulation.png" },
];

export default function Sidebar({ isCollapsed = false, onToggle }) {
  const { user, isAuthenticated, authLoading, logout } = useAuth();
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!accountRef.current) {
        return;
      }

      if (!accountRef.current.contains(event.target)) {
        setIsAccountMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setIsAccountMenuOpen(false);
  };

  const getAccountTitle = () => {
    if (authLoading) {
      return "Проверка входа";
    }

    if (isAuthenticated) {
      return user?.display_name || user?.email || "Пользователь";
    }

    return "Гость";
  };

  const getAccountSubtitle = () => {
    if (authLoading) {
      return "Проверяется учетная запись...";
    }

    if (isAuthenticated) {
      return user?.email || "Вы вошли в систему";
    }

    return "Демо-режим";
  };

  const getAvatarText = () => {
    if (authLoading) {
      return "…";
    }

    if (isAuthenticated) {
      return String(user?.display_name || user?.email || "П")
        .slice(0, 1)
        .toUpperCase();
    }

    return "?";
  };

  const toggleLabel = isCollapsed ? "Развернуть меню" : "Свернуть меню";

  return (
    <aside className={`app-sidebar ${isCollapsed ? "app-sidebar--collapsed" : ""}`}>
      <div className="app-sidebar__brand">
        <div className="app-sidebar__brand-main">
          <button
            className="app-sidebar__logo-button"
            type="button"
            onClick={isCollapsed ? onToggle : undefined}
            tabIndex={isCollapsed ? 0 : -1}
            aria-label={isCollapsed ? "Развернуть меню" : "Логотип приложения"}
            title={isCollapsed ? "Развернуть меню" : undefined}
          >
            <span className="app-sidebar__logo">
              <img src="/icons/app-logo.png" alt="" />
            </span>

            <span className="app-sidebar__logo-reveal" aria-hidden="true">
              <span className="app-sidebar__reveal-triangle" />
            </span>
          </button>

          <div className="app-sidebar__brand-text">
            <h1 className="app-sidebar__title">Warehouse MARL</h1>
            <p className="app-sidebar__subtitle">
              <span>Мультиагентная складская</span>
              <span>логистика</span>
            </p>
          </div>
        </div>

        <button
          className="app-sidebar__toggle"
          type="button"
          onClick={onToggle}
          aria-label={toggleLabel}
          title={toggleLabel}
        >
          <span className="app-sidebar__toggle-triangle" />
        </button>
      </div>

      <nav className="app-sidebar__nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            title={isCollapsed ? item.label : undefined}
            className={({ isActive }) =>
              `app-sidebar__link ${isActive ? "app-sidebar__link--active" : ""}`
            }
          >
            <span className="app-sidebar__link-icon">
              <img src={item.icon} alt="" />
            </span>
            <span className="app-sidebar__link-text">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="app-sidebar__account" ref={accountRef}>
        <button
          className="app-sidebar__account-trigger"
          type="button"
          onClick={() => setIsAccountMenuOpen((current) => !current)}
          title={isCollapsed ? getAccountTitle() : undefined}
        >
          <span className="app-sidebar__account-avatar">{getAvatarText()}</span>

          <span className="app-sidebar__account-info">
            <span className="app-sidebar__account-name">{getAccountTitle()}</span>
            <span className="app-sidebar__account-subtitle">{getAccountSubtitle()}</span>
          </span>

          <span className="app-sidebar__account-caret" aria-hidden="true" />
        </button>

        {isAccountMenuOpen ? (
          <div className="app-sidebar__account-menu">
            <div className="app-sidebar__account-menu-header">
              <strong>{getAccountTitle()}</strong>
              <span>{getAccountSubtitle()}</span>
            </div>

            {isAuthenticated ? (
              <>
                <Link
                  className="app-sidebar__account-menu-item"
                  to="/account"
                  onClick={() => setIsAccountMenuOpen(false)}
                >
                  Личный кабинет
                </Link>

                <button
                  className="app-sidebar__account-menu-item app-sidebar__account-menu-item--danger"
                  type="button"
                  onClick={handleLogout}
                >
                  Выйти
                </button>
              </>
            ) : (
              <>
                <Link
                  className="app-sidebar__account-menu-item"
                  to="/login"
                  onClick={() => setIsAccountMenuOpen(false)}
                >
                  Войти
                </Link>

                <Link
                  className="app-sidebar__account-menu-item app-sidebar__account-menu-item--primary"
                  to="/register"
                  onClick={() => setIsAccountMenuOpen(false)}
                >
                  Зарегистрироваться
                </Link>
              </>
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}