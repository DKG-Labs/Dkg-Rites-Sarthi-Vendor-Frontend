import { API_BASE_URL, getAuthToken } from './api';

/*
 * Stored files (IC, annexures, certificates …) saved as Azure blob URLs cannot be opened by the browser any more:
 * public access on the storage account is off. They are read through the backend with the login token.
 */
export const isAzureBlobUrl = (url) => typeof url === 'string' && /^https:\/\/[^/]+\.blob\.core\.windows\.net\//i.test(url.trim());

/** Blob of a stored file, read by the backend. */
export const fetchStoredFile = async (url) => {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE_URL}/stored-file?url=${encodeURIComponent(String(url).trim())}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(res.status === 404 ? 'The file was not found in storage.' : `Could not open the file (${res.status}).`);
  return res.blob();
};

/** Opens a stored file in a new tab, or downloads it when fileName is given. */
export const openStoredFile = async (url, fileName) => {
  const objUrl = URL.createObjectURL(await fetchStoredFile(url));
  if (fileName) {
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } else {
    window.open(objUrl, '_blank');
  }
  setTimeout(() => URL.revokeObjectURL(objUrl), 60000);
};
