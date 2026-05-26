import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import {
  createExperiment,
  deleteExperiment,
  getExperimentById,
  updateExperiment,
} from "../api/experiments";
import { getMaps } from "../api/maps";

import { useAuth } from "../auth/AuthContext";
import PageHeader from "../components/layout/PageHeader";
import SectionCard from "../components/ui/SectionCard";

const ALGORITHM_OPTIONS = ["idqn", "qmix", "mappo", "hybrid"];

const DEFAULT_ENV_CONFIG = {
  max_steps_per_episode: 60,
  num_agents: 2,
  observation_radius: 3,
  order_generation: {
    mode: "interval",
    interval: 8,
    max_active_orders: 1,
  },
  reward: {
    delivery_reward: 60,
    pickup_reward: 15,
    step_penalty: -0.01,
    wait_penalty: -0.02,
    collision_penalty: -1,
    invalid_action_penalty: -0.5,
    progress_reward: 0.4,
    regress_penalty: -0.2,
  },
  collision: {
    block_on_conflict: true,
  },
  termination: {
    stop_on_max_steps: true,
  },
};

const DEFAULT_ALGORITHM_PARAMS = {
  idqn: {
    gamma: 0.99,
    learning_rate: 0.0003,
    batch_size: 64,
    buffer_size: 20000,
    target_update_interval: 1000,
    hidden_dim: 128,
    epsilon_start: 1.0,
    epsilon_end: 0.05,
    epsilon_decay_steps: 6000,
  },
  qmix: {
    gamma: 0.99,
    learning_rate: 0.0001,
    batch_size: 64,
    buffer_size: 20000,
    target_update_interval: 1000,
    hidden_dim: 128,
    mixer_embed_dim: 32,
    epsilon_start: 1.0,
    epsilon_end: 0.05,
    epsilon_decay_steps: 6000,
    warmup_min_size: 2000,
    grad_clip_norm: 10.0,
    team_reward_mode: "mean",
    team_reward_clip: 10.0,
  },
  mappo: {
    gamma: 0.99,
    learning_rate: 0.0003,
    actor_learning_rate: 0.0003,
    critic_learning_rate: 0.0003,
    hidden_dim: 128,
    gae_lambda: 0.95,
    clip_epsilon: 0.2,
    ppo_epochs: 4,
    mini_batch_size: 256,
    value_loss_coef: 0.5,
    entropy_coef: 0.01,
    max_grad_norm: 0.5,
    rollout_episodes: 5,
    team_reward_mode: "mean",
    team_reward_clip: 10.0,
  },
  hybrid: {
    gamma: 0.99,
    learning_rate: 0.0002,
    batch_size: 64,
    buffer_size: 20000,
    target_update_interval: 1000,
    hidden_dim: 128,
    epsilon_start: 1.0,
    epsilon_end: 0.05,
    epsilon_decay_steps: 6000,
    grad_clip_norm: 5.0,
    imitation_coef: 0.15,
    td_loss_coef: 1.0,
    force_pick_drop: true,
    follow_assigned_path: true,
    override_wait_action: true,
    override_regressive_moves: true,
    resolve_conflicts_before_step: true,
  },
};

const ENV_CONFIG_SECTIONS = [
  {
    title: "Основные параметры среды",
    fields: [
      {
        path: ["max_steps_per_episode"],
        label: "Максимум шагов в эпизоде",
        type: "number",
        step: 1,
      },
      {
        path: ["num_agents"],
        label: "Количество агентов",
        type: "number",
        step: 1,
      },
      {
        path: ["observation_radius"],
        label: "Радиус наблюдения",
        type: "number",
        step: 1,
      },
    ],
  },
  {
    title: "Генерация заказов",
    fields: [
      {
        path: ["order_generation", "mode"],
        label: "Режим генерации заказов",
        type: "select",
        options: [
          { value: "interval", label: "По интервалу" },
          { value: "random", label: "Случайно" },
        ],
      },
      {
        path: ["order_generation", "interval"],
        label: "Интервал генерации",
        type: "number",
        step: 1,
      },
      {
        path: ["order_generation", "max_active_orders"],
        label: "Максимум активных заказов",
        type: "number",
        step: 1,
      },
    ],
  },
  {
    title: "Награды и штрафы",
    fields: [
      {
        path: ["reward", "delivery_reward"],
        label: "Награда за доставку",
        type: "number",
        step: 0.01,
      },
      {
        path: ["reward", "pickup_reward"],
        label: "Награда за подбор заказа",
        type: "number",
        step: 0.01,
      },
      {
        path: ["reward", "step_penalty"],
        label: "Штраф за шаг",
        type: "number",
        step: 0.01,
      },
      {
        path: ["reward", "wait_penalty"],
        label: "Штраф за ожидание",
        type: "number",
        step: 0.01,
      },
      {
        path: ["reward", "collision_penalty"],
        label: "Штраф за столкновение",
        type: "number",
        step: 0.01,
      },
      {
        path: ["reward", "invalid_action_penalty"],
        label: "Штраф за неверное действие",
        type: "number",
        step: 0.01,
      },
      {
        path: ["reward", "progress_reward"],
        label: "Награда за прогресс",
        type: "number",
        step: 0.01,
      },
      {
        path: ["reward", "regress_penalty"],
        label: "Штраф за регресс",
        type: "number",
        step: 0.01,
      },
    ],
  },
  {
    title: "Коллизии и завершение",
    fields: [
      {
        path: ["collision", "block_on_conflict"],
        label: "Блокировать движение при конфликте",
        type: "checkbox",
      },
      {
        path: ["termination", "stop_on_max_steps"],
        label: "Останавливать эпизод по лимиту шагов",
        type: "checkbox",
      },
    ],
  },
];

const ALGORITHM_PARAM_SECTIONS = {
  idqn: [
    {
      title: "Обучение IDQN",
      fields: [
        { path: ["gamma"], label: "Коэффициент дисконтирования", type: "number", step: 0.001 },
        { path: ["learning_rate"], label: "Скорость обучения", type: "number", step: 0.0001 },
        { path: ["batch_size"], label: "Размер батча", type: "number", step: 1 },
        { path: ["buffer_size"], label: "Размер буфера опыта", type: "number", step: 1 },
        { path: ["target_update_interval"], label: "Интервал обновления целевой сети", type: "number", step: 1 },
        { path: ["hidden_dim"], label: "Размер скрытого слоя", type: "number", step: 1 },
      ],
    },
    {
      title: "Исследование среды",
      fields: [
        { path: ["epsilon_start"], label: "Начальное значение ε", type: "number", step: 0.01 },
        { path: ["epsilon_end"], label: "Финальное значение ε", type: "number", step: 0.01 },
        { path: ["epsilon_decay_steps"], label: "Шагов затухания ε", type: "number", step: 1 },
      ],
    },
  ],
  qmix: [
    {
      title: "Обучение QMIX",
      fields: [
        { path: ["gamma"], label: "Коэффициент дисконтирования", type: "number", step: 0.001 },
        { path: ["learning_rate"], label: "Скорость обучения", type: "number", step: 0.0001 },
        { path: ["batch_size"], label: "Размер батча", type: "number", step: 1 },
        { path: ["buffer_size"], label: "Размер буфера опыта", type: "number", step: 1 },
        { path: ["target_update_interval"], label: "Интервал обновления целевой сети", type: "number", step: 1 },
        { path: ["hidden_dim"], label: "Размер скрытого слоя", type: "number", step: 1 },
        { path: ["mixer_embed_dim"], label: "Размер embedding слоя mixer-сети", type: "number", step: 1 },
        { path: ["warmup_min_size"], label: "Минимальный размер буфера для warmup", type: "number", step: 1 },
        { path: ["grad_clip_norm"], label: "Ограничение нормы градиента", type: "number", step: 0.1 },
      ],
    },
    {
      title: "Исследование среды и командная награда",
      fields: [
        { path: ["epsilon_start"], label: "Начальное значение ε", type: "number", step: 0.01 },
        { path: ["epsilon_end"], label: "Финальное значение ε", type: "number", step: 0.01 },
        { path: ["epsilon_decay_steps"], label: "Шагов затухания ε", type: "number", step: 1 },
        {
          path: ["team_reward_mode"],
          label: "Режим командной награды",
          type: "select",
          options: [
            { value: "mean", label: "Среднее" },
            { value: "sum", label: "Сумма" },
          ],
        },
        { path: ["team_reward_clip"], label: "Ограничение командной награды", type: "number", step: 0.1 },
      ],
    },
  ],
  mappo: [
    {
      title: "Обучение MAPPO",
      fields: [
        { path: ["gamma"], label: "Коэффициент дисконтирования", type: "number", step: 0.001 },
        { path: ["learning_rate"], label: "Общая скорость обучения", type: "number", step: 0.0001 },
        { path: ["actor_learning_rate"], label: "Скорость обучения actor", type: "number", step: 0.0001 },
        { path: ["critic_learning_rate"], label: "Скорость обучения critic", type: "number", step: 0.0001 },
        { path: ["hidden_dim"], label: "Размер скрытого слоя", type: "number", step: 1 },
        { path: ["gae_lambda"], label: "GAE lambda", type: "number", step: 0.01 },
        { path: ["clip_epsilon"], label: "PPO clip ε", type: "number", step: 0.01 },
        { path: ["ppo_epochs"], label: "Количество PPO эпох", type: "number", step: 1 },
        { path: ["mini_batch_size"], label: "Размер mini-batch", type: "number", step: 1 },
        { path: ["value_loss_coef"], label: "Коэффициент ошибки value-функции", type: "number", step: 0.01 },
        { path: ["entropy_coef"], label: "Коэффициент энтропии", type: "number", step: 0.001 },
        { path: ["max_grad_norm"], label: "Ограничение нормы градиента", type: "number", step: 0.1 },
        { path: ["rollout_episodes"], label: "Количество эпизодов в rollout", type: "number", step: 1 },
      ],
    },
    {
      title: "Командная награда",
      fields: [
        {
          path: ["team_reward_mode"],
          label: "Режим командной награды",
          type: "select",
          options: [
            { value: "mean", label: "Среднее" },
            { value: "sum", label: "Сумма" },
          ],
        },
        { path: ["team_reward_clip"], label: "Ограничение командной награды", type: "number", step: 0.1 },
      ],
    },
  ],
  hybrid: [
    {
      title: "Обучение HYBRID",
      fields: [
        { path: ["gamma"], label: "Коэффициент дисконтирования", type: "number", step: 0.001 },
        { path: ["learning_rate"], label: "Скорость обучения", type: "number", step: 0.0001 },
        { path: ["batch_size"], label: "Размер батча", type: "number", step: 1 },
        { path: ["buffer_size"], label: "Размер буфера опыта", type: "number", step: 1 },
        { path: ["target_update_interval"], label: "Интервал обновления целевой сети", type: "number", step: 1 },
        { path: ["hidden_dim"], label: "Размер скрытого слоя", type: "number", step: 1 },
        { path: ["epsilon_start"], label: "Начальное значение ε", type: "number", step: 0.01 },
        { path: ["epsilon_end"], label: "Финальное значение ε", type: "number", step: 0.01 },
        { path: ["epsilon_decay_steps"], label: "Шагов затухания ε", type: "number", step: 1 },
        { path: ["grad_clip_norm"], label: "Ограничение нормы градиента", type: "number", step: 0.1 },
        { path: ["imitation_coef"], label: "Коэффициент imitation loss", type: "number", step: 0.01 },
        { path: ["td_loss_coef"], label: "Коэффициент TD loss", type: "number", step: 0.01 },
      ],
    },
    {
      title: "Координация HYBRID",
      fields: [
        { path: ["force_pick_drop"], label: "Принудительно выполнять pick/drop", type: "checkbox" },
        { path: ["follow_assigned_path"], label: "Следовать назначенному пути", type: "checkbox" },
        { path: ["override_wait_action"], label: "Переопределять ожидание", type: "checkbox" },
        { path: ["override_regressive_moves"], label: "Переопределять регрессивные движения", type: "checkbox" },
        { path: ["resolve_conflicts_before_step"], label: "Разрешать конфликты перед шагом", type: "checkbox" },
      ],
    },
  ],
};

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

  return rawValue;
}

function formatFieldValue(field, value) {
  if (field.type === "checkbox") {
    return value ? "Да" : "Нет";
  }

  if (field.type === "select") {
    const found = field.options?.find((option) => option.value === value);
    return found ? found.label : value || "—";
  }

  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return String(value);
}

function mapIdToName(mapId, maps) {
  const found = maps.find((item) => String(item.id) === String(mapId));
  return found ? found.name : `Карта #${mapId}`;
}

function getExperimentAlgorithmName(experiment) {
  return experiment?.algorithm_name || experiment?.algorithm_config?.name || "idqn";
}

function hasEmptyNumberField(config, sections) {
  return sections.some((section) =>
    section.fields.some((field) => {
      if (field.type !== "number") {
        return false;
      }

      const value = getByPath(config, field.path);
      return value === "" || value === null || value === undefined || Number.isNaN(Number(value));
    })
  );
}

export default function ExperimentDetailsPage() {
  const { experimentId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  const backTo = searchParams.get("returnTo") || "/experiments";
  const backLabel = searchParams.get("returnLabel") || "Назад к списку экспериментов";

  const isCreatePage = !experimentId;

  const [mode, setMode] = useState(isCreatePage ? "edit" : "view");

  const [maps, setMaps] = useState([]);
  const [loadedExperimentId, setLoadedExperimentId] = useState(null);
  const [isDemoExperiment, setIsDemoExperiment] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedMapId, setSelectedMapId] = useState("");
  const [algorithmName, setAlgorithmName] = useState("idqn");
  const [envConfig, setEnvConfig] = useState(DEFAULT_ENV_CONFIG);
  const [algorithmParams, setAlgorithmParams] = useState(DEFAULT_ALGORITHM_PARAMS.idqn);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const selectedMapName = selectedMapId ? mapIdToName(selectedMapId, maps) : "—";

  const algorithmSections = useMemo(() => {
    return ALGORITHM_PARAM_SECTIONS[algorithmName] || [];
  }, [algorithmName]);

  const pageTitle = isCreatePage
    ? "Новый эксперимент"
    : name || (loadedExperimentId ? `Эксперимент #${loadedExperimentId}` : "Эксперимент");

  const pageSubtitle = isCreatePage
    ? "Создание новой конфигурации обучения"
    : mode === "edit"
      ? `Редактирование эксперимента #${loadedExperimentId || experimentId}`
      : `Просмотр эксперимента #${loadedExperimentId || experimentId}`;

  const canModifyExperiment = isCreatePage || (isAuthenticated && !isDemoExperiment);
  const canCreateRun = isAuthenticated && !isCreatePage;

  function resetForm(mapsSource = maps) {
    setLoadedExperimentId(null);
    setIsDemoExperiment(false);
    setName("");
    setDescription("");
    setAlgorithmName("idqn");
    setEnvConfig(DEFAULT_ENV_CONFIG);
    setAlgorithmParams(DEFAULT_ALGORITHM_PARAMS.idqn);
    setMessage("");

    if (mapsSource.length > 0) {
      setSelectedMapId(String(mapsSource[0].id));
    } else {
      setSelectedMapId("");
    }
  }

  function applyExperimentData(experiment) {
    const nextAlgorithmName = getExperimentAlgorithmName(experiment);

    setLoadedExperimentId(experiment.id);
    setIsDemoExperiment(Boolean(experiment.is_demo));
    setName(experiment.name || "");
    setDescription(experiment.description || "");
    setSelectedMapId(String(experiment.map_id || ""));
    setAlgorithmName(nextAlgorithmName);
    setEnvConfig(experiment.env_config || DEFAULT_ENV_CONFIG);
    setAlgorithmParams(
      experiment.algorithm_config?.params ||
        DEFAULT_ALGORITHM_PARAMS[nextAlgorithmName] ||
        {}
    );
  }

  const loadData = async () => {
    try {
      setLoading(true);
      setMessage("");

      const mapsData = await getMaps({ page: 1, page_size: 50 });
      setMaps(mapsData || []);

      if (isCreatePage) {
        resetForm(mapsData || []);
        setMode("edit");
        return;
      }

      const experiment = await getExperimentById(experimentId);

      if (!experiment) {
        setMessage("Эксперимент не найден");
        return;
      }

      applyExperimentData(experiment);
      setMode("view");
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось загрузить эксперимент");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [experimentId, isCreatePage]);

  const handleAlgorithmChange = (nextAlgorithm) => {
    setAlgorithmName(nextAlgorithm);
    setAlgorithmParams(DEFAULT_ALGORITHM_PARAMS[nextAlgorithm]);
  };

  const updateEnvValue = (field, rawValue) => {
    const value = normalizeFieldValue(field, rawValue);
    setEnvConfig((current) => setByPath(current, field.path, value));
  };

  const updateAlgorithmValue = (field, rawValue) => {
    const value = normalizeFieldValue(field, rawValue);
    setAlgorithmParams((current) => setByPath(current, field.path, value));
  };

  const validateExperiment = () => {
    if (!name.trim()) {
      setMessage("Укажите название эксперимента");
      return false;
    }

    if (!selectedMapId) {
      setMessage("Выберите карту");
      return false;
    }

    if (hasEmptyNumberField(envConfig, ENV_CONFIG_SECTIONS)) {
      setMessage("Заполните все числовые параметры среды");
      return false;
    }

    if (hasEmptyNumberField(algorithmParams, algorithmSections)) {
      setMessage("Заполните все числовые параметры алгоритма");
      return false;
    }

    return true;
  };

  const buildPayload = () => ({
    name: name.trim(),
    description: description.trim() || null,
    map_id: Number(selectedMapId),
    env_config: envConfig,
    algorithm_config: {
      name: algorithmName,
      params: algorithmParams,
    },
    tags: [],
  });

  const handleSave = async () => {
    try {
      setLoading(true);
      setMessage("");

      if (!canModifyExperiment) {
        setMessage("У вас нет прав на изменение этого эксперимента");
        return;
      }

      if (!validateExperiment()) {
        return;
      }

      const payload = buildPayload();

      if (isCreatePage) {
        const created = await createExperiment(payload);
        navigate(`/experiments/${created.id}`, { replace: true });
        return;
      }

      await updateExperiment(experimentId, payload);

      const updated = await getExperimentById(experimentId);
      applyExperimentData(updated);

      setMode("view");
      setMessage("Эксперимент успешно обновлен");
    } catch (error) {
      console.error(error);
      setMessage(
        error?.response?.data?.detail ||
          error.message ||
          "Не удалось сохранить эксперимент"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (isCreatePage || !experimentId || !canModifyExperiment) {
      return;
    }

    const confirmed = window.confirm(
      `Удалить эксперимент #${experimentId}? Это действие нельзя отменить.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      await deleteExperiment(experimentId);
      navigate("/experiments");
    } catch (error) {
      console.error(error);
      setMessage(error?.response?.data?.detail || "Не удалось удалить эксперимент");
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
        <label className="experiments-checkbox-field">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => onChange(field, event.target.checked)}
          />
          <span>{Boolean(value) ? "Включено" : "Выключено"}</span>
        </label>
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

  const renderEditableConfigSections = (sections, config, onChange) => (
    <div className="experiments-settings-sections">
      {sections.map((section) => (
        <section className="experiments-settings-section" key={section.title}>
          <h3>{section.title}</h3>

          <div className="experiments-settings-grid">
            {section.fields.map((field) => {
              const value = getByPath(config, field.path);

              return (
                <div className="experiments-settings-field" key={field.path.join(".")}>
                  <label className="label">{field.label}</label>
                  {renderFieldInput(field, value, onChange)}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  const renderReadonlyConfigSections = (sections, config) => (
    <div className="experiments-settings-sections">
      {sections.map((section) => (
        <section className="experiments-settings-section" key={section.title}>
          <h3>{section.title}</h3>

          <div className="experiments-settings-grid">
            {section.fields.map((field) => {
              const value = getByPath(config, field.path);

              return (
                <div className="experiments-readonly-field" key={field.path.join(".")}>
                  <span>{field.label}</span>
                  <strong>{formatFieldValue(field, value)}</strong>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  const renderConfigDetails = (title, subtitle, children, defaultOpen = false) => (
    <details className="experiments-config-details" open={defaultOpen}>
      <summary>
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span>Раскрыть</span>
      </summary>

      <div className="experiments-config-details__body">
        {children}
      </div>
    </details>
  );

  const renderSummary = () => (
    <div className="experiments-summary-grid experiments-summary-grid--compact">
      <div>
        <span>Алгоритм</span>
        <strong>{String(algorithmName || "—").toUpperCase()}</strong>
      </div>

      {selectedMapId ? (
        <div>
          <span>Карта</span>
          <strong>
            <Link
              className="experiments-entity-link"
              to={`/maps/${selectedMapId}?returnTo=${encodeURIComponent(
                `/experiments/${loadedExperimentId || experimentId}`
              )}&returnLabel=${encodeURIComponent("Назад к эксперименту")}`}
            >
              {selectedMapName}
            </Link>
          </strong>
        </div>
      ) : (
        <div>
          <span>Карта</span>
          <strong>—</strong>
        </div>
      )}
    </div>
  );

  const renderViewMode = () => (
    <div className="experiments-details-card">
      <div className="experiments-details-description">
        {description || "Описание не задано."}
      </div>

      {renderSummary()}

      <div className="experiments-readable-config">
        {renderConfigDetails(
          "Параметры среды",
          "Настройки окружения симуляции",
          renderReadonlyConfigSections(ENV_CONFIG_SECTIONS, envConfig)
        )}

        {renderConfigDetails(
          "Параметры алгоритма",
          `Настройки алгоритма ${String(algorithmName).toUpperCase()}`,
          renderReadonlyConfigSections(algorithmSections, algorithmParams)
        )}
      </div>
    </div>
  );

  const renderEditMode = () => (
    <div className="experiments-editor-layout">
      <div className="experiments-editor-main">
        <div className="experiments-details-card">
          <div className="experiments-editor-form">
            <div>
              <label className="label" htmlFor="experiment-name">
                Название эксперимента
              </label>
              <input
                id="experiment-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Например: IDQN на складе 12×10"
              />
            </div>

            <div>
              <label className="label" htmlFor="experiment-map">
                Карта
              </label>
              <select
                id="experiment-map"
                className="select"
                value={selectedMapId}
                onChange={(event) => setSelectedMapId(event.target.value)}
              >
                <option value="" disabled>
                  Выберите карту
                </option>
                {maps.map((mapItem) => (
                  <option key={mapItem.id} value={mapItem.id}>
                    {mapItem.name} (#{mapItem.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="experiment-algorithm">
                Алгоритм
              </label>
              <select
                id="experiment-algorithm"
                className="select"
                value={algorithmName}
                onChange={(event) => handleAlgorithmChange(event.target.value)}
              >
                {ALGORITHM_OPTIONS.map((algorithm) => (
                  <option key={algorithm} value={algorithm}>
                    {algorithm.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="experiments-description-row">
            <label className="label" htmlFor="experiment-description">
              Описание
            </label>
            <textarea
              id="experiment-description"
              className="textarea"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Краткое описание эксперимента"
            />
          </div>

          <div className="experiments-editable-config">
            {renderConfigDetails(
              "Параметры среды",
              "Настройки окружения симуляции. Значения по умолчанию можно оставить без изменений.",
              renderEditableConfigSections(ENV_CONFIG_SECTIONS, envConfig, updateEnvValue)
            )}

            {renderConfigDetails(
              "Параметры алгоритма",
              `Настройки алгоритма ${String(algorithmName).toUpperCase()}. Значения по умолчанию можно оставить без изменений.`,
              renderEditableConfigSections(
                algorithmSections,
                algorithmParams,
                updateAlgorithmValue
              )
            )}
          </div>
        </div>
      </div>

      <aside className="experiments-editor-side">
        <SectionCard title="Подсказка" subtitle="Что нужно для запуска обучения">
          <div className="experiments-helper-card">
            <strong>Минимальные параметры</strong>
            <p>
              У эксперимента должны быть название, карта, алгоритм, параметры среды и параметры алгоритма.
            </p>
          </div>

          <div className="experiments-helper-card">
            <strong>Смена алгоритма</strong>
            <p>
              При смене алгоритма параметры алгоритма заменяются на значения по умолчанию для выбранного метода.
            </p>
          </div>
        </SectionCard>
      </aside>
    </div>
  );

  const headerActions = isCreatePage ? (
    <button
      className="btn btn--primary"
      onClick={handleSave}
      disabled={loading}
      type="button"
    >
      Сохранить эксперимент
    </button>
  ) : mode === "view" ? (
    <>
      {canCreateRun ? (
        <Link
          className="btn btn--primary"
          to={`/runs/new?experimentId=${loadedExperimentId || experimentId}`}
        >
          Создать запуск
        </Link>
      ) : null}

      {canModifyExperiment ? (
        <>
          <button
            className="btn"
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
      ) : null}
    </>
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
        disabled={loading || isCreatePage}
        type="button"
      >
        Отмена
      </button>
    </>
  );

  return (
    <div className="stack-lg experiments-page">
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

      {message ? <div className="experiments-message">{message}</div> : null}

      {!isCreatePage && isDemoExperiment ? (
        <div className="experiments-message">
          Это демо-эксперимент. Его можно просматривать и запускать в симуляции, но нельзя изменять или удалять.
        </div>
      ) : null}

      {loading && !isCreatePage && !loadedExperimentId ? (
        <div className="empty-state">Загрузка эксперимента...</div>
      ) : mode === "view" && !isCreatePage ? (
        renderViewMode()
      ) : (
        renderEditMode()
      )}
    </div>
  );
}