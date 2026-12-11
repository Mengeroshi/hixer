/** Per-unit points by mix exclusivity. Multiply by line quantity. */
export function pointsPerUnit(exclusive: string | null | undefined): {
  buyer: number
  author: number
} {
  if (exclusive === "exclusivo") {
    return { buyer: 40, author: 30 }
  }
  if (exclusive === "limitada") {
    return { buyer: 20, author: 15 }
  }
  return { buyer: 10, author: 5 }
}
