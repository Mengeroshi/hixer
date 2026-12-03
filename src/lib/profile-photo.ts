export function profilePhotoName(name: string) {
  const cleaned = name.replace(/^@/, "").trim();
  return cleaned || "hixy";
}

export function blobatarSource(name: string) {
  return `https://blobatar.dev/avatar/${encodeURIComponent(profilePhotoName(name))}?size=512`;
}
