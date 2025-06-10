import axios from 'axios';

// Use only one API URL for all requests (Flask will proxy auth requests)
const API_URL = 'http://localhost:5001/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add token to requests if it exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Add response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    // Any status code within the 2xx range
    return response;
  },
  (error) => {
    // Handle errors but don't reload page
    console.error('API Error:', error.response?.data || error.message);
    // Just reject the promise instead of reloading
    return Promise.reject(error);
  }
);

export const auth = {
  login: async (email: string, password: string) => {
    try {
      const response = await api.post('/auth/login', { email, password });
      return response.data;
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    }
  },
  register: async (name: string, email: string, password: string) => {
    try {
      const response = await api.post('/auth/register', { name, email, password });
      return response.data;
    } catch (error) {
      console.error('Registration failed:', error);
      throw error;
    }
  },
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
};

export const courses = {
  getAll: async () => {
    const response = await api.get('/courses');
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get(`/courses/${id}`);
    return response.data;
  },
  enroll: async (courseId: string) => {
    const response = await api.post(`/courses/${courseId}/enroll`);
    return response.data;
  }
};

export const certifications = {
  getAll: async () => {
    const response = await api.get('/certifications');
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get(`/certifications/${id}`);
    return response.data;
  },
  purchase: async (certificationId: string) => {
    const response = await api.post(`/certifications/${certificationId}/purchase`);
    return response.data;
  }
};

export const user = {
  getProfile: async () => {
    const response = await api.get('/user/profile');
    return response.data;
  },
  updateProfile: async (data: any) => {
    const response = await api.put('/user/profile', data);
    return response.data;
  }
};

export const studentServices = {
  saveReport: async (reportData: any) => {
    try {
      const response = await api.post('/save-student-report', reportData);
      return response.data;
    } catch (error) {
      // Don't throw error here, just log it and return a "failed" status
      console.error('Error saving student report:', error);
      return { status: 'error', message: 'Failed to save report' };
    }
  },

  debugSubmission: async (questionId: number, code: string, language: string) => {
    try {
      const response = await api.post('/debug-student-submission', {
        questionId,
        code,
        language,
        student_id: JSON.parse(localStorage.getItem('user') || '{}').id
      });
      return response.data;
    } catch (error) {
      console.error('Debug submission failed:', error);
      throw error;
    }
  },
  
  executeCode: async (mode: string, questionId: number, code: string, language: string, input?: string, execution_id?: string) => {
    try {
      const response = await api.post('/execute-code', {
        mode,
        questionId,
        code,
        language,
        input,
        execution_id,
        student_id: JSON.parse(localStorage.getItem('user') || '{}').id
      });
      return response.data;
    } catch (error) {
      console.error('Code execution failed:', error);
      throw error;
    }
  },
  
  traceAnswer: async (questionId: number, answer: string) => {
    try {
      const response = await api.post('/check-trace-answer', {
        questionId,
        answer,
        student_id: JSON.parse(localStorage.getItem('user') || '{}').id
      });
      return response.data;
    } catch (error) {
      console.error('Trace answer submission failed:', error);
      throw error;
    }
  },

  mcqAnswer: async (questionId: number, selectedAnswer: string) => {
    try {
      const response = await api.post('/check-mcq-answer', {
        questionId,
        selectedAnswer,
        student_id: JSON.parse(localStorage.getItem('user') || '{}').id
      });
      return response.data;
    } catch (error) {
      console.error('MCQ answer submission failed:', error);
      throw error;
    }
  }
};

export default api;