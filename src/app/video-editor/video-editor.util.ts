export function setCursor(cursor: string): void {
  document.documentElement.style.cursor = cursor;

  if (document.body.style.cursor) {
    document.body.style.cursor = cursor;
  }
}
