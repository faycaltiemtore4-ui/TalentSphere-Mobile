import client from "../../services/http/client";

export const authApi = {
  // Renvoie { success, token, user }
  login: async (email, password) => {
    const { data } = await client.post("/api/auth/login", { email, password });
    return data;
  },

  // Renvoie { role, permissions: { gerer_employes: 2, ... } }
  permissions: async () => {
    const { data } = await client.get("/api/auth/me/permissions");
    return data;
  },

  // Renvoie { modules: ['biometrie', 'rfid'] }
  modules: async () => {
    const { data } = await client.get("/api/auth/me/modules");
    return data;
  },

  logout: () => client.post("/api/auth/logout"),
};
