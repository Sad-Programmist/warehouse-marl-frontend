import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (password.length < 8) {
      setMessage("Пароль должен содержать минимум 8 символов");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      await register({
        display_name: displayName.trim() || null,
        email: email.trim(),
        password,
      });

      navigate("/maps", { replace: true });
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось зарегистрироваться");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <PageHeader
        title="Регистрация"
        subtitle="Создайте учетную запись, чтобы получить доступ ко всем возможностям приложения."
      />

      <SectionCard title="Новая учетная запись">
        <form className="auth-form" onSubmit={handleSubmit}>
          <div>
            <label className="label" htmlFor="register-display-name">
              Имя
            </label>
            <input
              id="register-display-name"
              className="input"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Как к вам обращаться"
              autoComplete="name"
            />
          </div>

          <div>
            <label className="label" htmlFor="register-email">
              Электронная почта
            </label>
            <input
              id="register-email"
              className="input"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="register-password">
              Пароль
            </label>
            <input
              id="register-password"
              className="input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Минимум 8 символов"
              autoComplete="new-password"
              required
            />
          </div>

          {message ? <div className="auth-message">{message}</div> : null}

          <div className="auth-actions">
            <button className="btn btn--primary" type="submit" disabled={loading}>
              {loading ? "Создается учетная запись..." : "Зарегистрироваться"}
            </button>

            <Link className="btn" to="/login">
              Уже есть учетная запись
            </Link>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}