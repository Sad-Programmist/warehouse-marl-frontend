import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import MapGridEditor from "../components/MapGridEditor";
import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";
import { useAuth } from "../auth/AuthContext";
import {
  createMap,
  deleteMap,
  getMapById,
  updateMap,
} from "../api/maps";

const TOOLS = [
  { value: "shelf", label: "Стеллаж", color: "#2563eb" },
  { value: "blocked", label: "Препятствие", color: "#475569" },
  { value: "packing_station", label: "Станция упаковки", color: "#10b981" },
  { value: "spawn", label: "Точка старта", color: "#f59e0b" },
  { value: "erase", label: "Очистить клетку", color: "#ef4444" },
];

const LEGEND_ITEMS = [
  { key: "shelf", label: "Стеллаж", color: "#2563eb" },
  { key: "blocked", label: "Препятствие", color: "#475569" },
  { key: "packing_station", label: "Станция упаковки", color: "#10b981" },
  { key: "spawn", label: "Точка старта", color: "#f59e0b" },
];

function pointExists(points, x, y) {
  return points.some((point) => point.x === x && point.y === y);
}

function removePoint(points, x, y) {
  return points.filter((point) => !(point.x === x && point.y === y));
}

function removeCell(cells, x, y) {
  return cells.filter((cell) => !(cell.x === x && cell.y === y));
}

function clampDimension(value) {
  return Math.max(1, Math.min(200, Number(value)));
}

function getCellType(x, y, cells, spawnPoints, packingStations) {
  if (pointExists(spawnPoints, x, y)) {
    return "spawn";
  }

  if (pointExists(packingStations, x, y)) {
    return "packing_station";
  }

  const cell = cells.find((item) => item.x === x && item.y === y);
  return cell?.type || "empty";
}

function MapPreviewGrid({
  width,
  height,
  cells,
  spawnPoints,
  packingStations,
}) {
  const items = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const type = getCellType(x, y, cells, spawnPoints, packingStations);

      items.push(
        <div
          className={`maps-preview-grid__cell maps-preview-grid__cell--${type}`}
          key={`${x}-${y}`}
          title={`Клетка: строка ${y + 1}, столбец ${x + 1}`}
        />
      );
    }
  }

  return (
    <div className="maps-preview-grid-scroll">
      <div
        className="maps-preview-grid"
        style={{ "--maps-preview-columns": width }}
      >
        {items}
      </div>
    </div>
  );
}

export default function MapDetailsPage() {
  const { mapId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  const backTo = searchParams.get("returnTo") || "/maps";
  const backLabel = searchParams.get("returnLabel") || "Назад к списку карт";

  const isCreatePage = !mapId;

  const [mode, setMode] = useState(isCreatePage ? "edit" : "view");

  const [loadedMapId, setLoadedMapId] = useState(null);
  const [isDemoMap, setIsDemoMap] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [width, setWidth] = useState(12);
  const [height, setHeight] = useState(10);
  const [widthInput, setWidthInput] = useState("12");
  const [heightInput, setHeightInput] = useState("10");

  const [cells, setCells] = useState([]);
  const [spawnPoints, setSpawnPoints] = useState([]);
  const [packingStations, setPackingStations] = useState([]);
  const [selectedTool, setSelectedTool] = useState("shelf");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const totalSpecialCells = useMemo(() => {
    return cells.length + spawnPoints.length + packingStations.length;
  }, [cells, spawnPoints, packingStations]);

  const pageTitle = isCreatePage
    ? "Новая карта"
    : name || (loadedMapId ? `Карта #${loadedMapId}` : "Карта");

  const pageSubtitle = isCreatePage
    ? "Создание новой схемы склада"
    : mode === "edit"
      ? `Редактирование карты #${loadedMapId || mapId}`
      : `Просмотр карты #${loadedMapId || mapId}`;

  const canModifyMap = isCreatePage || (isAuthenticated && !isDemoMap);

  function resetEditor() {
    setLoadedMapId(null);
    setIsDemoMap(false);
    setName("");
    setDescription("");
    setWidth(12);
    setHeight(10);
    setWidthInput("12");
    setHeightInput("10");
    setCells([]);
    setSpawnPoints([]);
    setPackingStations([]);
    setSelectedTool("shelf");
    setMessage("");
  }

  function applyMapData(data) {
    setLoadedMapId(data.id);
    setIsDemoMap(Boolean(data.is_demo));
    setName(data.name || "");
    setDescription(data.description || "");
    setWidth(data.width);
    setHeight(data.height);
    setWidthInput(String(data.width));
    setHeightInput(String(data.height));
    setCells(data.cells || []);
    setSpawnPoints(data.spawn_points || []);
    setPackingStations(data.packing_stations || []);
    setSelectedTool("shelf");
  }

  useEffect(() => {
    if (isCreatePage) {
      resetEditor();
      setMode("edit");
      return;
    }

    const loadMap = async () => {
      try {
        setLoading(true);
        setMessage("");

        const data = await getMapById(mapId);
        applyMapData(data);
        setMode("view");
      } catch (error) {
        console.error(error);
        setMessage(error?.response?.data?.detail || "Не удалось загрузить карту");
      } finally {
        setLoading(false);
      }
    };

    loadMap();
  }, [mapId, isCreatePage]);

  const applyDimensions = (nextWidth, nextHeight) => {
    const safeWidth = clampDimension(nextWidth);
    const safeHeight = clampDimension(nextHeight);

    setWidth(safeWidth);
    setHeight(safeHeight);
    setWidthInput(String(safeWidth));
    setHeightInput(String(safeHeight));

    setCells((prev) => prev.filter((cell) => cell.x < safeWidth && cell.y < safeHeight));
    setSpawnPoints((prev) => prev.filter((point) => point.x < safeWidth && point.y < safeHeight));
    setPackingStations((prev) =>
      prev.filter((point) => point.x < safeWidth && point.y < safeHeight)
    );
  };

  const handleApplyDimensions = () => {
    const rawWidth = widthInput.trim();
    const rawHeight = heightInput.trim();

    if (!rawWidth || !rawHeight) {
      setMessage("Укажите корректные значения ширины и высоты");
      return;
    }

    const parsedWidth = Number(rawWidth);
    const parsedHeight = Number(rawHeight);

    if (
      Number.isNaN(parsedWidth) ||
      Number.isNaN(parsedHeight) ||
      parsedWidth <= 0 ||
      parsedHeight <= 0
    ) {
      setMessage("Ширина и высота должны быть положительными числами");
      return;
    }

    applyDimensions(parsedWidth, parsedHeight);
    setMessage("Размер сетки обновлен");
  };

  const handleCellClick = (x, y, tool) => {
    setMessage("");

    if (tool === "erase") {
      setCells((prev) => removeCell(prev, x, y));
      setSpawnPoints((prev) => removePoint(prev, x, y));
      setPackingStations((prev) => removePoint(prev, x, y));
      return;
    }

    if (tool === "spawn") {
      setCells((prev) => removeCell(prev, x, y));
      setPackingStations((prev) => removePoint(prev, x, y));

      setSpawnPoints((prev) => {
        if (pointExists(prev, x, y)) {
          return removePoint(prev, x, y);
        }

        return [...prev, { x, y }];
      });

      return;
    }

    if (tool === "packing_station") {
      setCells((prev) => removeCell(prev, x, y));
      setSpawnPoints((prev) => removePoint(prev, x, y));

      setPackingStations((prev) => {
        if (pointExists(prev, x, y)) {
          return removePoint(prev, x, y);
        }

        return [...prev, { x, y }];
      });

      return;
    }

    setSpawnPoints((prev) => removePoint(prev, x, y));
    setPackingStations((prev) => removePoint(prev, x, y));

    setCells((prev) => {
      const existingCell = prev.find((cell) => cell.x === x && cell.y === y);

      if (existingCell?.type === tool) {
        return removeCell(prev, x, y);
      }

      const filtered = removeCell(prev, x, y);
      return [...filtered, { x, y, type: tool }];
    });
  };

  const validateMap = () => {
    if (!name.trim()) {
      setMessage("У карты должно быть название");
      return false;
    }

    if (spawnPoints.length === 0) {
      setMessage("Добавьте хотя бы одну точку старта");
      return false;
    }

    if (packingStations.length === 0) {
      setMessage("Добавьте хотя бы одну станцию упаковки");
      return false;
    }

    return true;
  };

  const buildPayload = () => ({
    name: name.trim(),
    description: description.trim() || null,
    width: Number(width),
    height: Number(height),
    cells,
    spawn_points: spawnPoints,
    packing_stations: packingStations,
  });

  const handleSave = async () => {
    try {
      setLoading(true);
      setMessage("");

      if (!canModifyMap) {
        setMessage("У вас нет прав на изменение этой карты");
        return;
      }

      if (!validateMap()) {
        return;
      }

      const payload = buildPayload();

      if (isCreatePage) {
        const created = await createMap(payload);
        navigate(`/maps/${created.id}`, { replace: true });
        return;
      }

      await updateMap(mapId, payload);

      const updated = await getMapById(mapId);
      applyMapData(updated);

      setMode("view");
      setMessage("Карта успешно обновлена");
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось сохранить карту");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (isCreatePage || !mapId || !canModifyMap) {
      return;
    }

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
      navigate("/maps");
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось удалить карту");
    } finally {
      setLoading(false);
    }
  };

  const renderCompactSummary = () => (
    <div className="maps-compact-summary">
      <div>
        <span>Непустые клетки</span>
        <strong>{totalSpecialCells}</strong>
      </div>

      <div>
        <span>Точки старта / станции</span>
        <strong>
          {spawnPoints.length} / {packingStations.length}
        </strong>
      </div>
    </div>
  );

  const renderLegend = () => (
    <div className="maps-legend">
      {LEGEND_ITEMS.map((item) => (
        <div className="maps-legend__item" key={item.key}>
          <span style={{ backgroundColor: item.color }} />
          {item.label}
        </div>
      ))}
    </div>
  );

  const renderViewMode = () => (
    <div className="maps-details-card">
      <div className="maps-details-description">
        {description || "Описание не задано."}
      </div>

      <div className="maps-view-summary">
        <div>
          <span>Размер карты</span>
          <strong>
            {width} × {height}
          </strong>
        </div>

        <div>
          <span>Непустые клетки</span>
          <strong>{totalSpecialCells}</strong>
        </div>

        <div>
          <span>Точки старта / станции</span>
          <strong>
            {spawnPoints.length} / {packingStations.length}
          </strong>
        </div>
      </div>

      <MapPreviewGrid
        width={Number(width)}
        height={Number(height)}
        cells={cells}
        spawnPoints={spawnPoints}
        packingStations={packingStations}
      />

      {renderLegend()}
    </div>
  );

  const renderEditMode = () => (
    <div className="maps-editor-layout">
      <div className="maps-editor-main">
        <div className="maps-details-card">
          <div className="maps-editor-form">
            <div>
              <label className="label" htmlFor="map-name">
                Название карты
              </label>
              <input
                id="map-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Например: Склад 12×10"
              />
            </div>

            <div className="maps-dimensions-grid">
              <div>
                <label className="label" htmlFor="map-width">
                  Ширина
                </label>
                <input
                  id="map-width"
                  className="input"
                  inputMode="numeric"
                  value={widthInput}
                  onChange={(event) =>
                    setWidthInput(event.target.value.replace(/[^\d]/g, ""))
                  }
                />
              </div>

              <div>
                <label className="label" htmlFor="map-height">
                  Высота
                </label>
                <input
                  id="map-height"
                  className="input"
                  inputMode="numeric"
                  value={heightInput}
                  onChange={(event) =>
                    setHeightInput(event.target.value.replace(/[^\d]/g, ""))
                  }
                />
              </div>
            </div>

            <div className="inline-row">
              <button className="btn" onClick={handleApplyDimensions} type="button">
                Применить размер
              </button>
            </div>
          </div>

          <div className="maps-description-row">
            <label className="label" htmlFor="map-description">
              Описание
            </label>
            <textarea
              id="map-description"
              className="textarea"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Краткое описание карты"
            />
          </div>

          <div className="maps-grid-scroll">
            <MapGridEditor
              width={Number(width)}
              height={Number(height)}
              cells={cells}
              spawnPoints={spawnPoints}
              packingStations={packingStations}
              selectedTool={selectedTool}
              onCellClick={handleCellClick}
            />
          </div>

          {renderLegend()}
        </div>
      </div>

      <aside className="maps-editor-side">
        <SectionCard
          title="Сводка карты"
          subtitle="Краткая информация о текущей схеме"
        >
          {renderCompactSummary()}
        </SectionCard>

        <SectionCard
          title="Инструменты"
          subtitle="Выберите тип клетки и нажмите на нужную клетку сетки"
        >
          <div className="maps-tool-list">
            {TOOLS.map((tool) => (
              <button
                key={tool.value}
                type="button"
                className={`maps-tool-button ${
                  selectedTool === tool.value ? "maps-tool-button--active" : ""
                }`}
                style={{ "--tool-color": tool.color }}
                onClick={() => setSelectedTool(tool.value)}
              >
                <span />
                <strong>{tool.label}</strong>
              </button>
            ))}
          </div>

          <div className="maps-helper-card">
            <strong>Обязательные элементы</strong>
            <p>
              Для сохранения нужна минимум одна точка старта и одна станция упаковки.
              Повторное нажатие выбранным инструментом очищает клетку.
            </p>
          </div>
        </SectionCard>
      </aside>
    </div>
  );

  const headerActions = isCreatePage ? (
    <>
      <button
        className="btn btn--primary"
        onClick={handleSave}
        disabled={loading}
        type="button"
      >
        Сохранить карту
      </button>

      <button
        className="btn"
        onClick={resetEditor}
        disabled={loading}
        type="button"
      >
        Очистить
      </button>
    </>
  ) : mode === "view" ? (
    canModifyMap ? (
      <>
        <button
          className="btn btn--primary"
          onClick={() => setMode("edit")}
          disabled={loading}
          type="button"
        >
          Редактировать
        </button>

        <button
          className="btn btn--danger"
          onClick={handleDelete}
          disabled={loading}
          type="button"
        >
          Удалить
        </button>
      </>
    ) : null
  ) : (
    <>
      <button
        className="btn btn--primary"
        onClick={handleSave}
        disabled={loading}
        type="button"
      >
        Сохранить изменения
      </button>

      <button
        className="btn"
        onClick={() => setMode("view")}
        disabled={loading}
        type="button"
      >
        Отмена
      </button>
    </>
  );

  return (
    <div className="stack-lg maps-page">
      <div className="inline-row">
        <Link to={backTo} className="muted">
          ← {backLabel}
        </Link>
      </div>

      <PageHeader
        title={pageTitle}
        subtitle={pageSubtitle}
        actions={headerActions}
      />

      {message ? <div className="maps-message">{message}</div> : null}

      {!isCreatePage && isDemoMap ? (
        <div className="maps-message">
          Это демо-карта. Ее можно просматривать, но нельзя изменять или удалять.
        </div>
      ) : null}

      {loading && !isCreatePage && !loadedMapId ? (
        <div className="empty-state">Загрузка карты...</div>
      ) : mode === "view" && !isCreatePage ? (
        renderViewMode()
      ) : (
        renderEditMode()
      )}
    </div>
  );
}