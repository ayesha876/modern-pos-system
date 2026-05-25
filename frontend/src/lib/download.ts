import { api } from './api';

const dateStamp = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const triggerBlobDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 100);
};

export const downloadFromApi = async (
  endpoint: string,
  params: Record<string, string | undefined>,
  baseFilename: string,
  ext: string
): Promise<void> => {
  const response = await api.get(endpoint, {
    params,
    responseType: 'blob',
  });
  triggerBlobDownload(response.data as Blob, `${baseFilename}_${dateStamp()}.${ext}`);
};
