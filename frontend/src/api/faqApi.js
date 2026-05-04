import api from "./axiosInstance";

export const getDefaultFaqs = () => api.get("/faqs/");

export const searchFaqs = (q) =>
  api.get("/faqs/search", { params: { q } });
