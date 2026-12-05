import axios from "axios";
import {
  clearAuth,
  getRefreshToken,
  getToken,
  saveTokenPair,
} from "./authStorage";

// The browser receives only the public API address, never server credentials.
const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

const apiClient = axios.create({
  baseURL,
  headers: { Accept: "application/json" },
});

apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token && !config.url?.includes("/auth/token/refresh/")) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      const refresh = getRefreshToken();
      if (refresh) {
        originalRequest._retry = true;
        try {
          // Use bare Axios so an expired access token cannot intercept refresh.
          const { data } = await axios.post(`${baseURL}/auth/token/refresh/`, { refresh });
          saveTokenPair({ access: data.access, refresh: data.refresh ?? refresh });
          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers.Authorization = `Bearer ${data.access}`;
          return apiClient(originalRequest);
        } catch {
          // An invalid refresh token ends the session below.
        }
      }

      if (getToken()) {
        clearAuth();
        window.dispatchEvent(new Event("auth:logout"));
      }
    }
    return Promise.reject(error);
  },
);

export default apiClient;
