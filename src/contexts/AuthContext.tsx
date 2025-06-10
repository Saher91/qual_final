import React, { createContext, useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axios from 'axios';

// API base URL
const API_URL = 'http://localhost:5001/api';

// Add a logging interceptor for better debugging
axios.interceptors.request.use(
  config => {
    console.log(`Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  error => {
    console.error('Request Error:', error);
    return Promise.reject(error);
  }
);

axios.interceptors.response.use(
  response => {
    console.log(`Response: ${response.status} from ${response.config.url}`);
    return response;
  },
  error => {
    console.error('Response Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

interface User {
  id: number;
  email: string;
  full_name: string;
  role: string;
  avatar_url?: string;
  bio?: string;
  title?: string;
  department?: string;
  last_login?: string;
}

interface AuthResponse {
  message: string;
  user: User;
  token: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user is already logged in
    const storedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
      setIsAuthenticated(true);
      
      // Setup axios auth header for future requests
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }
  }, []);

  const validateCredentials = (email: string, password: string): boolean => {
    if (!email || !password) return false;
    if (password.length < 6) return false;
    if (!/\S+@\S+\.\S+/.test(email)) return false;
    return true;
  };

  const login = async (email: string, password: string) => {
    try {
      if (!validateCredentials(email, password)) {
        throw new Error('Invalid credentials');
      }

      // Call login API
      const response = await axios.post<AuthResponse>(`${API_URL}/auth/login`, {
        email,
        password
      });
      
      const { user: userData, token } = response.data;
      
      // Store user data and token
      setUser(userData);
      setIsAuthenticated(true);
      localStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('token', token);
      
      // Setup axios auth header for future requests
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
      toast.success('Successfully logged in!');
      navigate('/exam-test');
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || 'Login failed';
      toast.error(errorMessage);
      throw new Error(errorMessage);
    }
  };

  const register = async (name: string, email: string, password: string) => {
    try {
      if (!name || !validateCredentials(email, password)) {
        throw new Error('Invalid registration data');
      }

      // Call register API
      const response = await axios.post<AuthResponse>(`${API_URL}/auth/register`, {
        full_name: name,
        email,
        password
      });
      
      const { user: userData, token } = response.data;
      
      // Store user data and token
      setUser(userData);
      setIsAuthenticated(true);
      localStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('token', token);
      
      // Setup axios auth header for future requests
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
      toast.success('Successfully registered!');
      navigate('/exam-test');
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || 'Registration failed';
      toast.error(errorMessage);
      throw new Error(errorMessage);
    }
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('adminAuthenticated');
    delete axios.defaults.headers.common['Authorization'];
    toast.success('Successfully logged out!');
    navigate('/', { replace: true });
  };

  const value = {
    user,
    isAuthenticated,
    login,
    register,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};