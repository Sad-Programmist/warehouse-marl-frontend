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

export const getExperimentsPage = async (params = {}) => {
  const response = await apiClient.get("/api/experiments", { params });

  return normalizePaginatedResponse(
    response.data,
    params.page || 1,
    params.page_size || 6
  );
};

export const getExperiments = async (params = {}) => {
  const data = await getExperimentsPage(params);
  return data.items;
};

export const getExperimentById = async (experimentId) => {
  const response = await apiClient.get(`/api/experiments/${experimentId}`);
  return response.data;
};

export const createExperiment = async (payload) => {
  const response = await apiClient.post("/api/experiments", payload);
  return response.data;
};

export const updateExperiment = async (experimentId, payload) => {
  const response = await apiClient.put(`/api/experiments/${experimentId}`, payload);
  return response.data;
};

export const deleteExperiment = async (experimentId) => {
  await apiClient.delete(`/api/experiments/${experimentId}`);
};