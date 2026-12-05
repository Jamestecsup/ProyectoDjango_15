import apiClient from "./apiClient";

const resource = "/orders/";

export const orderService = {
  async list() {
    const { data } = await apiClient.get(resource);
    return data;
  },

  async get(id) {
    const { data } = await apiClient.get(`${resource}${id}/`);
    return data;
  },

  async create(items) {
    const { data } = await apiClient.post(resource, { items });
    return data;
  },
};
