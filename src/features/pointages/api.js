import client from '../../services/http/client';

export const pointagesApi = {
  list: async (params = {}) => {
    const normalized = { ...params };
    if (normalized.date && !normalized.du && !normalized.au) {
      normalized.du = `${normalized.date}T00:00:00.000Z`;
      normalized.au = `${normalized.date}T23:59:59.999Z`;
    }
    delete normalized.date;

    const cleanParams = Object.fromEntries(
      Object.entries(normalized).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const { data } = await client.get('/api/pointages', { params: cleanParams });
    if (Array.isArray(data)) return { items: data, total: data.length };
    return {
      items: data?.pointages || data?.items || data?.data || [],
      total: data?.total ?? (data?.pointages?.length || 0),
    };
  },
  pointageMobile: async (payload) => {
    const { data } = await client.post('/api/pointages/mobile', payload);
    return data;
  },
  presences: async (params = {}) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const { data } = await client.get('/api/presences', { params: cleanParams });
    return Array.isArray(data) ? data : data?.presences || data?.items || [];
  },
  recalculerPresences: async (payload = {}) => {
    const { data } = await client.post('/api/presences/recalculer', payload);
    return data;
  },
  justifierPresence: async (employeId, date, payload) => {
    const { data } = await client.put(
      `/api/presences/${employeId}/${encodeURIComponent(date)}/justifier`,
      payload
    );
    return data;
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
