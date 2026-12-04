import client from '../../services/http/client';

export const employesApi = {
  list: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const { data } = await client.get('/api/employes', { params: cleanParams });
    return Array.isArray(data) ? data : data?.employes || [];
  },
  create: async (payload) => {
    const { data } = await client.post('/api/employes', payload);
    return data;
  },
  enroler: async (id, payload = {}) => {
    const { data } = await client.post(`/api/employes/${id}/enroler`, payload);
    return data;
  },
  horaires: async (params = {}) => {
    const { data } = await client.get('/api/horaires', { params });
    return Array.isArray(data) ? data : data?.horaires || [];
  },
  createHoraire: async (payload) => {
    const { data } = await client.post('/api/horaires', payload);
    return data;
  },
  joursFeries: async (params = {}) => {
    const { data } = await client.get('/api/jours-feries', { params });
    return Array.isArray(data) ? data : data?.jours_feries || [];
  },
  createJourFerie: async (payload) => {
    const { data } = await client.post('/api/jours-feries', payload);
    return data;
  },
};
