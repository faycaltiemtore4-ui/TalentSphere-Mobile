import client from '../../services/http/client';

export const pointeusesApi = {
  list: async (params = {}) => {
    const { data } = await client.get('/api/pointeuses', { params });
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
    const { data } = await client.get('/api/sites', { params: { entreprise_id: entrepriseId } });
    return Array.isArray(data) ? data : [];
  },
  departementsForSite: async (siteId) => {
    const { data } = await client.get('/api/departements', { params: { site_id: siteId } });
    return Array.isArray(data) ? data : [];
  },
};
