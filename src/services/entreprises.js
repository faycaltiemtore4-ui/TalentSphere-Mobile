// src/services/entreprises.js
import api from "./api";

export const getEntreprises = async () => {
  const response = await api.get("/entreprises");
  return response.data;
};

export const createEntreprise = async (data) => {
  const response = await api.post("/entreprises", data);
  return response.data;
};
