import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { getExperiments } from "../api/experiments";
import { getMaps } from "../api/maps";
import { createRun } from "../api/runs";

import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";

const SELECT_PAGE_SIZE = 50;

const DEFAULT_TRAINING_CONFIG = {
  num_episodes: 500,
  eval_every: 10,
  checkpoint_every: 25,
  seed: 42,
  device: "cpu",
};

const DEFAULT_EVALUATION_CONFIG = {
  num_eval_episodes: 5,
  deterministic: true,
  benchmark_scenarios: ["base"],
};

const TRAINING_FIELDS = [
  {
    path: ["num_episodes"],
    label: "Количество эпизодов",
    type: "number",
    step: 1,
  },
  {
    path: ["eval_every"],
    label: "Оценивать каждые N эпизодов",
    type: "number",
    step: 1,
  },
  {
    path: ["checkpoint_every"],
    label: "Сохранять контрольную точку каждые N эпизодов",
    type: "number",
    step: 1,
  },
  {
    path: ["seed"],
    label: "Seed",
    type: "number",
    step: 1,
  },
  {
    path: ["device"],
    label: "Устройство",
    type: "select",
    options: [
      { value: "cpu", label: "CPU" },
      { value: "cuda", label: "CUDA" },
    ],
  },
];

const EVALUATION_FIELDS = [
  {
    path: ["num_eval_episodes"],
    label: "Количество эпизодов оценки",
    type: "number",
    step: 1,
  },
  {
    path: ["deterministic"],
    label: "Детерминированная оценка",
    type: "checkbox",
  },
  {
    path: ["benchmark_scenarios"],
    label: "Сценарии проверки",
    type: "textList",
    placeholder: "base, stress",
  },
];

function getByPath(source, path) {
  return path.reduce((current, key) => {
    if (current === null || current === undefined) {
      return undefined;
    }

    return current[key];
  }, source);
}

function setByPath(source, path, value) {
  const [firstKey, ...rest] = path;

  if (!firstKey) {
    return value;
  }

  return {
    ...source,
    [firstKey]:
      rest.length === 0
        ? value
        : setByPath(source?.[firstKey] || {}, rest, value),
  };
}

function normalizeFieldValue(field, rawValue) {
  if (field.type === "number") {
    return rawValue === "" ? "" : Number(rawValue);
  }

  if (field.type === "checkbox") {
    return Boolean(rawValue);
  }

  if (field.type === "textList") {
    return String(rawValue || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return rawValue;
}

function hasEmptyNumberField(config, fields) {
  return fields.some((field) => {
    if (field.type !== "number") {
      return false;
    }

    const value = getByPath(config, field.path);
    return (
      value === "" ||
      value === null ||
      value === undefined ||
      Number.isNaN(Number(value))
    );
  });
}

function getExperimentAlgorithmName(experiment) {
  return experiment?.algorithm_name || experiment?.algorithm_config?.name || "—";
}

function mapIdToName(mapId, maps) {
  const found = maps.find((item) => String(item.id) === String(mapId));
  return found ? found.name : `Карта #${mapId}`;
}

export default function RunCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [experiments, setExperiments] = useState([]);
  const [maps, setMaps] = useState([]);
  const [selectedExperimentId, setSelectedExperimentId] = useState(
    searchParams.get("experimentId") || ""
  );

  const [trainingConfig, setTrainingConfig] = useState(DEFAULT_TRAINING_CONFIG);
  const [evaluationConfig, setEvaluationConfig] = useState(DEFAULT_EVALUATION_CONFIG);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const selectedExperiment = useMemo(() => {
    return experiments.find((item) => String(item.id) === String(selectedExperimentId));
  }, [experiments, selectedExperimentId]);

  const selectedMapName = selectedExperiment?.map_id
    ? mapIdToName(selectedExperiment.map_id, maps)
    : "—";

  const loadExperiments = async () => {
    try {
      setLoading(true);
      setMessage("");

      const [experimentsData, mapsData] = await Promise.all([
        getExperiments({ page: 1, page_size: SELECT_PAGE_SIZE }),
        getMaps({ page: 1, page_size: SELECT_PAGE_SIZE }),
      ]);

      setExperiments(experimentsData || []);
      setMaps(mapsData || []);

      if (!selectedExperimentId && experimentsData?.length > 0) {
        setSelectedExperimentId(String(experimentsData[0].id));
      }
    } catch (error) {
      console.error(error);
      setMessage("Не удалось загрузить эксперименты");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExperiments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateTrainingValue = (field, rawValue) => {
    const value = normalizeFieldValue(field, rawValue);
    setTrainingConfig((current) => setByPath(current, field.path, value));
  };

  const updateEvaluationValue = (field, rawValue) => {
    const value = normalizeFieldValue(field, rawValue);
    setEvaluationConfig((current) => setByPath(current, field.path, value));
  };

  const validateRun = () => {
    if (!selectedExperimentId) {
      setMessage("Выберите эксперимент");
      return false;
    }

    if (hasEmptyNumberField(trainingConfig, TRAINING_FIELDS)) {
      setMessage("Заполните все числовые параметры обучения");
      return false;
    }

    if (hasEmptyNumberField(evaluationConfig, EVALUATION_FIELDS)) {
      setMessage("Заполните все числовые параметры оценки");
      return false;
    }

    if (!evaluationConfig.benchmark_scenarios?.length) {
      setMessage("Укажите хотя бы один сценарий проверки");
      return false;
    }

    return true;
  };

  const handleCreateRun = async () => {
    try {
      setLoading(true);
      setMessage("");

      if (!validateRun()) {
        return;
      }

      const payload = {
        experiment_id: Number(selectedExperimentId),
        seed: Number(trainingConfig.seed),
        training_config: trainingConfig,
        evaluation_config: evaluationConfig,
      };

      const created = await createRun(payload);
      navigate(`/runs/${created.id}`);
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось сохранить запуск");
    } finally {
      setLoading(false);
    }
  };

  const renderFieldInput = (field, value, onChange) => {
    if (field.type === "select") {
      return (
        <select
          className="select"
          value={value ?? ""}
          onChange={(event) => onChange(field, event.target.value)}
        >
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    if (field.type === "checkbox") {
      return (
        <label className="runs-checkbox-field">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => onChange(field, event.target.checked)}
          />
          <span>{Boolean(value) ? "Включено" : "Выключено"}</span>
        </label>
      );
    }

    if (field.type === "textList") {
      return (
        <input
          className="input"
          value={Array.isArray(value) ? value.join(", ") : value || ""}
          placeholder={field.placeholder || ""}
          onChange={(event) => onChange(field, event.target.value)}
        />
      );
    }

    return (
      <input
        className="input"
        type="number"
        step={field.step || 1}
        value={value ?? ""}
        onChange={(event) => onChange(field, event.target.value)}
      />
    );
  };

  const renderSettingsFields = (fields, config, onChange) => (
    <div className="runs-settings-grid">
      {fields.map((field) => {
        const value = getByPath(config, field.path);

        return (
          <div className="runs-settings-field" key={field.path.join(".")}>
            <label className="label">{field.label}</label>
            {renderFieldInput(field, value, onChange)}
          </div>
        );
      })}
    </div>
  );

  const headerActions = (
    <button
      className="btn btn--primary"
      onClick={handleCreateRun}
      disabled={loading}
      type="button"
    >
      Сохранить запуск
    </button>
  );

  return (
    <div className="stack-lg runs-page">
      <div className="inline-row">
        <Link to="/runs" className="muted">
          ← Назад к списку запусков
        </Link>
      </div>

      <PageHeader
        title="Новый запуск"
        subtitle="Создание запуска обучения для выбранного эксперимента."
        actions={headerActions}
      />

      {message ? <div className="runs-message">{message}</div> : null}

      <div className="runs-create-layout">
        <div className="runs-create-main">
          <div className="runs-details-card">
            <div className="runs-create-form">
              <div>
                <label className="label" htmlFor="run-experiment">
                  Эксперимент
                </label>
                <select
                  id="run-experiment"
                  className="select"
                  value={selectedExperimentId}
                  onChange={(event) => setSelectedExperimentId(event.target.value)}
                >
                  <option value="" disabled>
                    Выберите эксперимент
                  </option>

                  {experiments.map((experiment) => (
                    <option key={experiment.id} value={experiment.id}>
                      {experiment.name} (#{experiment.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <details className="runs-config-details" open>
              <summary>
                <div>
                  <h3>Параметры обучения</h3>
                  <p>Количество эпизодов, контрольные точки, seed и устройство обучения.</p>
                </div>
                <span>Раскрыть</span>
              </summary>

              <div className="runs-config-details__body">
                {renderSettingsFields(TRAINING_FIELDS, trainingConfig, updateTrainingValue)}
              </div>
            </details>

            <details className="runs-config-details">
              <summary>
                <div>
                  <h3>Параметры оценки</h3>
                  <p>Настройки детерминированной оценки после обучения.</p>
                </div>
                <span>Раскрыть</span>
              </summary>

              <div className="runs-config-details__body">
                {renderSettingsFields(EVALUATION_FIELDS, evaluationConfig, updateEvaluationValue)}
              </div>
            </details>
          </div>
        </div>

        <aside className="runs-create-side">
          <SectionCard title="Эксперимент" subtitle="Выбранная конфигурация обучения">
            {selectedExperiment ? (
              <div className="runs-selected-experiment">
                <div>
                  <span>Эксперимент</span>
                  <strong>
                    <Link
                      className="runs-entity-link"
                      to={`/experiments/${selectedExperiment.id}`}
                    >
                      {selectedExperiment.name}
                    </Link>
                  </strong>
                </div>

                <div>
                  <span>Алгоритм</span>
                  <strong>{String(getExperimentAlgorithmName(selectedExperiment)).toUpperCase()}</strong>
                </div>

                <div>
                  <span>Карта</span>
                  <strong>
                    <Link
                      className="runs-entity-link"
                      to={`/maps/${selectedExperiment.map_id}?returnTo=${encodeURIComponent(
                        `/runs/new?experimentId=${selectedExperiment.id}`
                      )}&returnLabel=${encodeURIComponent("Назад к созданию запуска")}`}
                    >
                      {selectedMapName}
                    </Link>
                  </strong>
                </div>
              </div>
            ) : (
              <div className="empty-state">Эксперимент не выбран.</div>
            )}
          </SectionCard>

          <SectionCard title="Подсказка" subtitle="Что будет после создания">
            <div className="runs-helper-card">
              <strong>Запуск создается без обучения</strong>
              <p>
                После создания откроется страница запуска. Обучение можно будет запустить там.
              </p>
            </div>

            <div className="runs-helper-card">
              <strong>Seed</strong>
              <p>
                Seed берется из параметров обучения и сохраняется отдельно в запуске.
              </p>
            </div>
          </SectionCard>
        </aside>
      </div>
    </div>
  );
}