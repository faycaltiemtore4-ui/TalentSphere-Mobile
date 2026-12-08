import client from '../../services/http/client';

export const pointagesApi = {
  list: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const { data } = await client.get('/api/pointages', { params: cleanParams });
    if (Array.isArray(data)) return { items: data, total: data.length };
    return {
      items: data?.pointages || data?.items || data?.data || [],
      total: data?.total ?? (data?.pointages?.length || 0),
    };
  },
  presences: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const { data } = await client.get('/api/presences', { params: cleanParams });
    return Array.isArray(data) ? data : data?.presences || data?.items || [];
  },
  stats: async () => {
    const { data } = await client.get('/api/admin/stats');
    return data;
  },
  logs: async () => {
    const { data } = await client.get('/api/admin/logs');
    return Array.isArray(data) ? data : data?.logs || [];
  },
};
