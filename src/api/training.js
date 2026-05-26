import apiClient from "./client";

export const startIDQNTraining = async (runId) => {
  const response = await apiClient.post(`/api/training/idqn/start/${runId}`);
  return response.data;
};

export const startQMIXTraining = async (runId) => {
  const response = await apiClient.post(`/api/training/qmix/start/${runId}`);
  return response.data;
};

export const startMAPPOTraining = async (runId) => {
  const response = await apiClient.post(`/api/training/mappo/start/${runId}`);
  return response.data;
};

export const startHybridTraining = async (runId) => {
  const response = await apiClient.post(`/api/training/hybrid/start/${runId}`);
  return response.data;
};

export const stopTraining = async () => {
  const response = await apiClient.post("/api/training/stop");
  return response.data;
};

export const getTrainingStatus = async () => {
  const response = await apiClient.get("/api/training/status");
  return response.data;
};