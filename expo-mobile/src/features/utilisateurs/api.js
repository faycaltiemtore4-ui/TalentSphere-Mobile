import client from '../../services/http/client';

export const utilisateursApi = {
  list: async () => {
    const { data } = await client.get('/api/utilisateurs');
    return Array.isArray(data) ? data : data?.utilisateurs || [];
  },
  create: async (payload) => {
    const { data } = await client.post('/api/utilisateurs', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await client.put(`/api/utilisateurs/${id}`, payload);
    return data;
  },
  getPermissions: async (id) => {
    const { data } = await client.get(`/api/utilisateurs/${id}/permissions`);
    return data;
  },
  updatePermissions: async (id, permissions) => {
    const { data } = await client.put(`/api/utilisateurs/${id}/permissions`, { permissions });
    return data;
  },
};
