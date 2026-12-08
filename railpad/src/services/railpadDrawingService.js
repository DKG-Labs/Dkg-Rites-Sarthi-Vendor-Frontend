import { API_BASE_URL } from './config';

// Rail Pad drawing masters (pad types, GRSP / CGRSP / NCRGRSP drawings, NCRGRSP catalog) – backend GET /api/railpad/drawings
const authHeaders = () => {
  const token = localStorage.getItem('railpad_token') || localStorage.getItem('authToken') || localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${String(token).replace(/^Bearer\s+/i, '')}` } : {};
};

export const railpadDrawingService = {
  getAll: async () => {
    const response = await fetch(`${API_BASE_URL}/railpad/drawings`, { headers: authHeaders() });
    if (!response.ok) throw new Error('Failed to load Rail Pad drawings');
    const json = await response.json();
    return json?.responseData;
  }
};
