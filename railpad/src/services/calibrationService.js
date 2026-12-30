import { API_BASE_URL } from './config';

/**
 * Rail Pad plant calibration register (Mandatory Documents / Instrument / Gauge list), kept per plant in the
 * rail_calibration_* tables via /api/railpad/calibration. The vendor is taken from the login token.
 */
const BASE = `${API_BASE_URL}/railpad/calibration`;

const authHeader = () => {
    const token = localStorage.getItem('railpad_token') || localStorage.getItem('authToken') || localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
};
const headers = () => ({ 'Content-Type': 'application/json', ...authHeader() });

const TIMEOUT_MS = 30000;
const UPLOAD_TIMEOUT_MS = 120000;

/** fetch with a timeout, so a hung request never freezes the screen (FRONTEND_DESIGN_RULES §1.10). */
const fetchWithTimeout = async (url, options = {}, timeoutMs = TIMEOUT_MS) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
        if (err.name === 'AbortError') throw new Error('The server took too long to respond. Please try again.');
        throw new Error('Could not reach the server. Check your connection and try again.');
    } finally {
        clearTimeout(timer);
    }
};

/** Backend error text (InvalidInput / Unauthorized messages) or a generic one. */
const errorOf = async (res, fallback) => {
    const body = await res.json().catch(() => null);
    return new Error(body?.responseStatus?.message || `${fallback} (HTTP ${res.status})`);
};

const calibrationService = {
    /** The plant's register { plantId, certificateFile, certificateFileName, items: [...] }, or null when not registered. */
    getByPlant: async (plantId) => {
        const res = await fetchWithTimeout(`${BASE}?plantId=${encodeURIComponent(plantId)}`, { headers: headers() });
        if (!res.ok) throw await errorOf(res, 'Failed to load calibration records');
        return (await res.json())?.responseData || null;
    },

    /**
     * Uploads a file to Azure Blob for the plant: kind 'combined' (PDF / ZIP, 10 MB) or 'item' (PDF, 2 MB).
     * Returns { path, fileName } to put in the register.
     */
    uploadFile: async (plantId, file, kind) => {
        const form = new FormData();
        form.append('file', file);
        const url = `${BASE}/upload?plantId=${encodeURIComponent(plantId)}&kind=${kind}`;
        const res = await fetchWithTimeout(url, { method: 'POST', headers: authHeader(), body: form }, UPLOAD_TIMEOUT_MS);
        if (!res.ok) throw await errorOf(res, 'Upload failed');
        return (await res.json())?.responseData;
    },

    /** A saved file of the plant's register as a Blob (for View / Download). */
    getFile: async (plantId, path) => {
        const res = await fetchWithTimeout(`${BASE}/file?plantId=${encodeURIComponent(plantId)}&path=${encodeURIComponent(path)}`, { headers: authHeader() }, UPLOAD_TIMEOUT_MS);
        if (!res.ok) throw await errorOf(res, 'Could not open the file');
        return res.blob();
    },

    /** Save / update the whole register of the plant; returns the saved register. */
    saveRegistration: async (register) => {
        const res = await fetchWithTimeout(BASE, { method: 'PUT', headers: headers(), body: JSON.stringify(register) });
        if (!res.ok) throw await errorOf(res, 'Registration failed');
        return (await res.json())?.responseData || null;
    }
};

export default calibrationService;
