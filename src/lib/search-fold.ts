/** Lowercase + strip accents so "angel" matches "Ángel". */
export function foldSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
}
