import apiClient from "./client";

const normalizePaginatedResponse = (data, fallbackPage = 1, fallbackPageSize = 6) => {
  if (Array.isArray(data)) {
    return {
      items: data,
      total: data.length,
      page: fallbackPage,
      page_size: fallbackPageSize,
      pages: data.length > 0 ? 1 : 0,
    };
  }

  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: Number(data?.total || 0),
    page: Number(data?.page || fallbackPage),
    page_size: Number(data?.page_size || fallbackPageSize),
    pages: Number(data?.pages || 0),
  };
};

const normalizeRunParams = (paramsOrExperimentId = {}) => {
  if (paramsOrExperimentId === null || paramsOrExperimentId === undefined) {
    return {};
  }

  if (typeof paramsOrExperimentId === "number" || typeof paramsOrExperimentId === "string") {
    return { experiment_id: paramsOrExperimentId };
  }

  return paramsOrExperimentId;
};

export const getRunsPage = async (paramsOrExperimentId = {}) => {
  const params = normalizeRunParams(paramsOrExperimentId);
  const response = await apiClient.get("/api/runs", { params });

  return normalizePaginatedResponse(
    response.data,
    params.page || 1,
    params.page_size || 6
  );
};

export const getRuns = async (paramsOrExperimentId = {}) => {
  const data = await getRunsPage(paramsOrExperimentId);
  return data.items;
};

export const getRunById = async (runId) => {
  const response = await apiClient.get(`/api/runs/${runId}`);
  return response.data;
};

export const getRunMetrics = async (runId) => {
  const response = await apiClient.get(`/api/runs/${runId}/metrics`);
  return response.data;
};

export const compareRuns = async (runIds) => {
  const response = await apiClient.post("/api/runs/compare", {
    run_ids: runIds,
  });

  return response.data;
};

export const createRun = async (payload) => {
  const response = await apiClient.post("/api/runs", payload);
  return response.data;
};

export const deleteRun = async (runId) => {
  await apiClient.delete(`/api/runs/${runId}`);
};

export const startRun = async (runId) => {
  const response = await apiClient.post(`/api/runs/${runId}/start`);
  return response.data;
};

export const stopRun = async (runId) => {
  const response = await apiClient.post(`/api/runs/${runId}/stop`);
  return response.data;
};