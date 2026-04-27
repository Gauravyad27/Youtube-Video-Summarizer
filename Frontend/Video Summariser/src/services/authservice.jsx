const USER_KEY = "user";
const TOKEN_KEY = "token";

export function getStoredAuth() {
  const storedUser = localStorage.getItem(USER_KEY);
  const storedToken = localStorage.getItem(TOKEN_KEY);

  if (!storedUser || !storedToken) {
    return { user: null, token: null };
  }

  return {
    user: JSON.parse(storedUser),
    token: storedToken,
  };
}

export function saveAuth(user, token) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuth() {
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(TOKEN_KEY);
}

export function signupUser({ name, email, password }) {
  if (!name || !email || !password) {
    throw new Error("All fields are required.");
  }

  const newUser = { name, email };
  const fakeToken = "fake-jwt-token";
  saveAuth(newUser, fakeToken);
  return { user: newUser, token: fakeToken };
}

export function loginUser({ email, password }) {
  if (!email || !password) {
    throw new Error("All fields are required.");
  }

  const { user } = getStoredAuth();
  if (!user || user.email !== email) {
    throw new Error("User not found. Please sign up first.");
  }

  const fakeToken = "fake-jwt-token";
  saveAuth(user, fakeToken);
  return { user, token: fakeToken };
}
