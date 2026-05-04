import api from "./axiosInstance";

export const searchKb = (query) =>
  api.post("/kb/search", { query });
