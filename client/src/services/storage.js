const USER_KEY = "pr_de_user";

export function loadUser() {
  try {
    const user = JSON.parse(localStorage.getItem(USER_KEY));
    if (!user || !["id", "login", "fullName", "role"].every((key) => key in user)) return null;
    return { id: user.id, login: user.login, fullName: user.fullName, role: user.role };
  } catch {
    return null;
  }
}

export function saveUser(user) {
  localStorage.setItem(USER_KEY, JSON.stringify({ id: user.id, login: user.login, fullName: user.fullName, role: user.role }));
}

export function clearUser() {
  localStorage.removeItem(USER_KEY);
}
