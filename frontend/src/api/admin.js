import api from "./client";

export const adminApi = {
  dashboard: () => api.get("/admin/dashboard"),
  users: (params) => api.get("/admin/users", { params }),
  updateUser: (id, payload) => api.patch(`/admin/users/${id}`, payload),
  items: (params) => api.get("/admin/items", { params }),
  approveItem: (id, itemType, remarks) =>
    api.put(`/admin/items/${id}/approve`, remarks ? { remarks } : null, {
      params: { item_type: itemType },
    }),
  rejectItem: (id, itemType, remarks) =>
    api.put(`/admin/items/${id}/reject`, { remarks }, { params: { item_type: itemType } }),
  recoverItem: (id, itemType) =>
    api.put(`/admin/items/${id}/recover`, null, { params: { item_type: itemType } }),
  deleteItem: (id, itemType) => api.delete(`/admin/items/${itemType}/${id}`),
  claims: (params) => api.get("/admin/claims", { params }),
};
