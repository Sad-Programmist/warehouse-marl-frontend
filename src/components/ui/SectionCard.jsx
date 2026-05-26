import React from "react";

export default function SectionCard({
  title,
  subtitle,
  actions = null,
  children,
  muted = false,
  style = {},
}) {
  return (
    <section
      className={`section-card ${muted ? "section-card--muted" : ""}`}
      style={style}
    >
      {(title || subtitle || actions) && (
        <div className="section-card__header">
          <div>
            {title ? <h2 className="section-card__title">{title}</h2> : null}
            {subtitle ? <p className="section-card__subtitle">{subtitle}</p> : null}
          </div>

          {actions ? (
            <div className="section-card__actions">
              {actions}
            </div>
          ) : null}
        </div>
      )}

      {children}
    </section>
  );
}