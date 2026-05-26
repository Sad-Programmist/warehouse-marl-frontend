import React from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../auth/AuthContext";

export default function GuestNotice({
  text = "Сейчас вы просматриваете демонстрационные данные. Создание и изменение объектов доступно после регистрации.",
}) {
  const { isGuest, authLoading } = useAuth();

  if (authLoading || !isGuest) {
    return null;
  }

  return (
    <div className="guest-notice">
      <div>
        <strong>Демо-режим</strong>
        <p>{text}</p>
      </div>

      <div className="guest-notice__actions">
        <Link className="btn btn--primary" to="/register">
          Зарегистрироваться
        </Link>
        <Link className="btn" to="/login">
          Войти
        </Link>
      </div>
    </div>
  );
}