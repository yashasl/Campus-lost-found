import api from "./client";

function itemApi(resource) {
  return {
    list: (params) => api.get(`/${resource}`, { params }),
    get: (id) => api.get(`/${resource}/${id}`),
    create: (formData) => api.post(`/${resource}`, formData),
    update: (id, formData) => api.put(`/${resource}/${id}`, formData),
    remove: (id) => api.delete(`/${resource}/${id}`),
    matches: (id) => api.get(`/${resource}/${id}/matches`),
  };
}

export const lostApi = itemApi("lost-items");
export const foundApi = itemApi("found-items");
