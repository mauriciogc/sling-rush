// The pictures of each section and connector, taken by dev/scripts/pics.ts: only their addresses, each downloaded once it is seen.
export const slug = (name: string): string => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll(' ', '-');
/** (run by node, for that script, there is no Vite) */
const all: Record<string, string> = import.meta.env ? import.meta.glob<string>('../pics/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }) : {};
export const picture = (name: string): string => all[`../pics/${slug(name)}.webp`];
