import api from "./client";

export const claimsApi = {
  create: (payload) => api.post("/claims", payload),
  myClaims: (params) => api.get("/claims/my-claims", { params }),
  get: (id) => api.get(`/claims/${id}`),
  review: (id, payload) => api.put(`/claims/${id}/review`, payload),
};
