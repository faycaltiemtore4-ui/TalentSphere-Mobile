import client from '../../services/http/client';

export const utilisateursApi = {
  list: async () => {
    const { data } = await client.get('/api/admin/utilisateurs');
    return Array.isArray(data) ? data : data?.utilisateurs || [];
  },
  create: async (payload) => {
    const { data } = await client.post('/api/auth/register', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await client.put(`/api/admin/utilisateurs/${id}`, payload);
    return data;
  },
  setSites: async (id, siteIds) => {
    const { data } = await client.put(`/api/admin/utilisateurs/${id}/sites`, {
      site_ids: siteIds,
    });
    return data;
  },
  setEntreprises: async (id, entrepriseIds) => {
    const { data } = await client.put(`/api/admin/utilisateurs/${id}/entreprises`, {
      entreprise_ids: entrepriseIds,
    });
    return data;
  },
  getPermissions: async (id) => {
    const { data } = await client.get(`/api/admin/utilisateurs/${id}/permissions`);
    return data;
  },
  setPermission: async (id, permission, actif) => {
    const { data } = await client.put(`/api/admin/utilisateurs/${id}/permissions`, {
      permission,
      actif,
    });
    return data;
  },
  resetPermission: async (id, permission) => {
    const { data } = await client.delete(
      `/api/admin/utilisateurs/${id}/permissions/${encodeURIComponent(permission)}`
    );
    return data;
  },
};
