export const PX_PER_MM = 96 / 25.4;

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 0);
}

type ShareResult = 'shared' | 'downloaded' | 'cancelled';

export async function shareOrDownloadFile(
  blob: Blob,
  filename: string,
  mimeType = 'application/pdf',
): Promise<ShareResult> {
  const file = new File([blob], filename, { type: mimeType });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Any other failure → fall through to the download fallback.
    }
  }

  downloadBlob(blob, filename);
  return 'downloaded';
}
