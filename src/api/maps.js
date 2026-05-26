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

export const getMapsPage = async (params = {}) => {
  const response = await apiClient.get("/api/maps", { params });

  return normalizePaginatedResponse(
    response.data,
    params.page || 1,
    params.page_size || 6
  );
};

export const getMaps = async (params = {}) => {
  const data = await getMapsPage(params);
  return data.items;
};

export const getMapById = async (mapId) => {
  const response = await apiClient.get(`/api/maps/${mapId}`);
  return response.data;
};

export const createMap = async (payload) => {
  const response = await apiClient.post("/api/maps", payload);
  return response.data;
};

export const updateMap = async (mapId, payload) => {
  const response = await apiClient.put(`/api/maps/${mapId}`, payload);
  return response.data;
};

export const deleteMap = async (mapId) => {
  await apiClient.delete(`/api/maps/${mapId}`);
};