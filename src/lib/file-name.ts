// Turns a title into a safe part of a file name: "Chiesa di S. Martino" -> "Chiesa-di-S-Martino".
export const fileNamePart = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');
