/** "Barbearia do Zé & Filhos" → "barbearia-do-ze-filhos" */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
}

/** Slugs that would collide with pages of the web app. */
export const RESERVED_SLUGS = new Set([
  'api',
  'entrar',
  'criar-conta',
  'painel',
  'agendamento',
  'bookings',
  'docs',
  'admin',
  'login',
  'static',
  '_next',
]);
