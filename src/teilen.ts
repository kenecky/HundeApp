/** Datei über den Android-Teilen-Dialog weitergeben, sonst herunterladen. */
export async function dateiTeilen(inhalt: string, name: string, typ: string, titel: string): Promise<'geteilt' | 'geladen' | 'abgebrochen'> {
  const blob = new Blob([inhalt], { type: typ });
  const file = new File([blob], name, { type: typ });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: titel });
      return 'geteilt';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'abgebrochen';
      // z. B. Dateityp nicht teilbar → herunterladen
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'geladen';
}
