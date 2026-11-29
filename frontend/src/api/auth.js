import api from "./client";

export const authApi = {
  firebase: (idToken) => api.post("/auth/firebase", { id_token: idToken }),
  me: () => api.get("/auth/me"),
};
