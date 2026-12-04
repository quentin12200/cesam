// Ne naviguer qu'à l'intérieur de CESAM, en conservant les paramètres du formulaire.
export function loginReturnPath(value: string | null): string {
  if (!value || !value.startsWith("/") || /^\/[\\/]/.test(value) || /[\u0000-\u0020\u007f]/.test(value)) return "/";
  const origin = "https://cesam.invalid";
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin || /^\/[\\/]/.test(url.pathname)) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
