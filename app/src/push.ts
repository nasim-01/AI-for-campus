import type { Language } from './data';
export function pushSupported() { return false; }
export async function enablePush(_api: <T>(path: string, body?: unknown) => Promise<T>, _lang: Language) { return false; }
