import api from "./client";

export const usersApi = {
  dashboard: () => api.get("/users/dashboard"),
  publicStats: () => api.get("/stats/public"),
};
