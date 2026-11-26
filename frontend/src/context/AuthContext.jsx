import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('gridguard_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('gridguard_token'));
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('gridguard_token');
    localStorage.removeItem('gridguard_user');
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const profile = await authApi.getProfile();
          setUser(profile);
          localStorage.setItem('gridguard_user', JSON.stringify(profile));
        } catch (err) {
          console.error('Token verification failed:', err);
          logout();
        }
      }
      setLoading(false);
    };
    initAuth();
  }, [token, logout]);

  const login = async (usernameOrEmail, password) => {
    const data = await authApi.login({
      username_or_email: usernameOrEmail,
      password: password,
    });
    setToken(data.access_token);
    localStorage.setItem('gridguard_token', data.access_token);

    const profile = await authApi.getProfile();
    setUser(profile);
    localStorage.setItem('gridguard_user', JSON.stringify(profile));
    return profile;
  };

  const register = async (userData) => {
    await authApi.register(userData);
    return await login(userData.username, userData.password);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
