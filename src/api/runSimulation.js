import apiClient, { buildWebSocketUrl } from "./client";

export const startRunSimulation = async (runId) => {
  const response = await apiClient.post(`/api/runs/${runId}/simulation/start`);
  return response.data;
};

export const stepRunSimulation = async (runId) => {
  const response = await apiClient.post(`/api/runs/${runId}/simulation/step`);
  return response.data;
};

export const playRunSimulation = async (
  runId,
  payload = { step_interval_seconds: 0.7 }
) => {
  const response = await apiClient.post(
    `/api/runs/${runId}/simulation/play`,
    payload
  );
  return response.data;
};

export const pauseRunSimulation = async (runId) => {
  const response = await apiClient.post(`/api/runs/${runId}/simulation/pause`);
  return response.data;
};

export const stopRunSimulation = async (runId) => {
  const response = await apiClient.post(`/api/runs/${runId}/simulation/stop`);
  return response.data;
};

export const getRunSimulationState = async (runId) => {
  const response = await apiClient.get(`/api/runs/${runId}/simulation/state`);
  return response.data;
};

export const getRunSimulationMetricsSummary = async (runId) => {
  const response = await apiClient.get(
    `/api/runs/${runId}/simulation/metrics/summary`
  );
  return response.data;
};

export const getRunSimulationMetricsTimeSeries = async (runId) => {
  const response = await apiClient.get(
    `/api/runs/${runId}/simulation/metrics/timeseries`
  );
  return response.data;
};

export function getRunSimulationWsUrl(runId) {
  return buildWebSocketUrl(`/api/runs/${runId}/simulation/ws`);
}

export function buildRunSimulationWebSocketUrl(runId) {
  return getRunSimulationWsUrl(runId);
}