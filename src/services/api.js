import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

// L'adresse de ton backend sur Render
const API_URL = "https://pointeuse-backend-tlh8.onrender.com/api";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Cette fonction s'exécute avant chaque requête.
// Elle récupère le Token stocké sur le téléphone et l'ajoute à l'en-tête.
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem("@TalentSphere:token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

export default api;
