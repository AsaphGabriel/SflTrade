/**
 * Emite logs de diagnóstico exclusivamente em ambiente de desenvolvimento (Vite DEV),
 * mantendo o console de produção limpo sem suprimir console.warn / console.error reais.
 */
export function debugLog(...args: unknown[]): void {
  if (import.meta.env?.DEV) {
    console.debug(...args);
  }
}
