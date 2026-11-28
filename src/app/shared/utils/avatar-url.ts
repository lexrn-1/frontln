/** Same HTTPS constraints as the backend ProfileDraft; never use arbitrary URL schemes. */
export function avatarUrl(value: string | null | undefined): string | null {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password && !url.hash
      ? value : null;
  } catch { return null; }
}
