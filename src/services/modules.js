// src/services/modules.js
import api from "./api";

export const getModulesEntreprise = async (entrepriseId, token) => {
  const response = await api.get(`/admin/entreprises/${entrepriseId}/modules`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};

export const activerModule = async (entrepriseId, moduleCode, token) => {
  const response = await api.put(
    `/admin/entreprises/${entrepriseId}/modules/${moduleCode}`,
    {},
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return response.data;
};

export const desactiverModule = async (entrepriseId, moduleCode, token) => {
  const response = await api.delete(
    `/admin/entreprises/${entrepriseId}/modules/${moduleCode}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  return response.data;
};

export const getEntreprises = async (token) => {
  const response = await api.get("/entreprises", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data;
};
