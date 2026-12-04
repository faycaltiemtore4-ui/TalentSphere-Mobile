import client from '../../services/http/client';

export const pointeusesApi = {
  list: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const { data } = await client.get('/api/pointeuses', { params: cleanParams });
    return Array.isArray(data) ? data : data?.pointeuses || [];
  },
  get: async (id) => {
    const { data } = await client.get(`/api/pointeuses/${id}`);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await client.put(`/api/pointeuses/${id}`, payload);
    return data;
  },
  create: async (payload) => {
    const { data } = await client.post('/api/pointeuses', payload);
    return data;
  },
  sitesForEntreprise: async (entrepriseId) => {
    const params = entrepriseId ? { entreprise_id: entrepriseId } : {};
    const { data } = await client.get('/api/sites', { params });
    return Array.isArray(data) ? data : [];
  },
  createSite: async (payload) => {
    const { data } = await client.post('/api/sites', payload);
    return data;
  },
  updateSite: async (id, payload) => {
    const { data } = await client.put(`/api/sites/${id}`, payload);
    return data;
  },
  deleteSite: async (id) => {
    const { data } = await client.delete(`/api/sites/${id}`);
    return data;
  },
  departementsForSite: async (siteId) => {
    const params = siteId ? { site_id: siteId } : {};
    const { data } = await client.get('/api/departements', { params });
    return Array.isArray(data) ? data : [];
  },
  departementsForEntreprise: async (entrepriseId) => {
    const params = entrepriseId ? { entreprise_id: entrepriseId } : {};
    const { data } = await client.get('/api/departements', { params });
    return Array.isArray(data) ? data : [];
  },
  createDepartement: async (payload) => {
    const { data } = await client.post('/api/departements', payload);
    return data;
  },
  updateDepartement: async (id, payload) => {
    const { data } = await client.put(`/api/departements/${id}`, payload);
    return data;
  },
  deleteDepartement: async (id) => {
    const { data } = await client.delete(`/api/departements/${id}`);
    return data;
  },
};
