import apiClient from "./client";

export const getAccountSummary = async () => {
  const response = await apiClient.get("/api/account/summary");
  return response.data;
};

export const resetAccountData = async () => {
  const response = await apiClient.delete("/api/account/data");
  return response.data;
};