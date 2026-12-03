function usernameCandidate(value: string) {
  const username = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 20);
  return /^[a-z0-9.]{3,20}$/.test(username) ? username : null;
}

export function usernameFromGoogle(
  email: string | null | undefined,
  name: string | null | undefined,
) {
  const local = email?.split("@")[0];
  if (local) {
    const fromEmail = usernameCandidate(local);
    if (fromEmail) {
      return fromEmail;
    }
  }

  if (!name) {
    return null;
  }

  return usernameCandidate(name.trim().replace(/\s+/g, "."));
}
