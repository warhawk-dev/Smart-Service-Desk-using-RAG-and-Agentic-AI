import api from "./axiosInstance";

export const login = (email, password) =>
  api.post("/auth/login", { email, password });

export const logout = () => api.post("/auth/logout");

export const registerCustomer = (name, email, password) =>
  api.post("/auth/register/customer", { name, email, password });

export const updateProfile = (payload) =>
  api.put("/auth/profile", payload);
