import React from "react";

function resolveVariant(status) {
  const value = String(status || "").toLowerCase();

  if (["completed", "завершен", "завершено", "ok", "success"].includes(value)) {
    return "success";
  }

  if (["running", "active", "in_progress", "выполняется"].includes(value)) {
    return "primary";
  }

  if (["failed", "error", "ошибка"].includes(value)) {
    return "danger";
  }

  if (["stopped", "paused", "остановлен"].includes(value)) {
    return "warning";
  }

  return "neutral";
}

export default function StatusBadge({ text, variant = null }) {
  const resolvedVariant = variant || resolveVariant(text);

  return (
    <span className={`status-badge status-badge--${resolvedVariant}`}>
      <span className="status-badge__dot" />
      <span>{text}</span>
    </span>
  );
}