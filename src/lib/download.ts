export function saveUrl(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

/** The byte order mark makes Excel read names like "Kyanjin" and "·" as UTF-8. */
export function saveFile(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  saveUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
