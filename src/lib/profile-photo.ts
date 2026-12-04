export function profilePhotoName(name: string) {
  const cleaned = name.replace(/^@/, "").trim();
  return cleaned || "hixy";
}

export function blobatarSource(name: string) {
  const seed = encodeURIComponent(profilePhotoName(name));
  return `https://blobatar.dev/avatar/${seed}?size=512&background=circle`;
}
