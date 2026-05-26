import React from "react";
import { Navigate, useLocation } from "react-router-dom";

import { useAuth } from "../../auth/AuthContext";

export default function ProtectedRoute({ children }) {
  const location = useLocation();
  const { authLoading, isAuthenticated } = useAuth();

  if (authLoading) {
    return (
      <div className="empty-state">
        Проверяется авторизация...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return children;
}