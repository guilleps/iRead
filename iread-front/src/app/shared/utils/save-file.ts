/** Descarga un archivo generado en el navegador (ej. un Excel que devolvió la API). */
export function saveFile(file: Blob, fileName: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // El navegador ya tomó el archivo: se libera en el siguiente ciclo.
  setTimeout(() => URL.revokeObjectURL(url));
}
