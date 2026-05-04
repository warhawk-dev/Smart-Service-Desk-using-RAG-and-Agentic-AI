import axios from "axios";

const api = axios.create({
  baseURL: "/",           // Vite proxy forwards to http://localhost:8000
  withCredentials: true,  // send HttpOnly JWT cookie automatically
});

// On 401: clear stored user and redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("ssd_user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default api;
