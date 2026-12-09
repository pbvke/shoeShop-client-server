const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001/api").replace(/\/$/, "");

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new Error("Не удалось подключиться к серверу. Проверьте, что он запущен.");
  }
  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) throw new Error(data?.error || `Ошибка сервера (${response.status}).`);
  return data;
}

function jsonOptions(method, body, userId) {
  return {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(userId ? { "x-user-id": String(userId) } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
}

export function getCategories() {
  return request("/categories");
}

export function getProducts({ search = "", categoryId = "all", sort = "" } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (categoryId !== "all" && categoryId !== "") params.set("categoryId", categoryId);
  if (sort) params.set("sort", sort);
  const query = params.toString();
  return request(`/products${query ? `?${query}` : ""}`);
}

export function getProduct(id) {
  return request(`/products/${id}`);
}

export function login(loginName) {
  return request("/auth/login", jsonOptions("POST", { login: loginName }));
}

export function getOrders(userId) {
  return request("/orders", jsonOptions("GET", undefined, userId));
}

export function createOrder(userId, productId, quantity) {
  return request("/orders", jsonOptions("POST", { productId, quantity }, userId));
}

export function updateOrder(userId, id, status) {
  return request(`/orders/${id}`, jsonOptions("PATCH", { status }, userId));
}

export function deleteOrder(userId, id) {
  return request(`/orders/${id}`, jsonOptions("DELETE", undefined, userId));
}
