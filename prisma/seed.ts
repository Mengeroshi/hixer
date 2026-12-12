import { readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { hash } from "bcryptjs"
import { UTApi, UTFile } from "uploadthing/server"
import { PrismaClient } from "../generated/prisma/index.js"
import { recipes, shop } from "../src/data/afterglow.ts"
import {
  priceDisplayFromVariants,
  type MixExtra,
  type MixVariant,
} from "../src/lib/mix-pricing.ts"
import { DEFAULT_PAYOUT } from "../src/lib/payout.ts"

const db = new PrismaClient()
const seedRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

async function resolveOwnerImage(localPath: string | undefined, slug: string) {
  if (!localPath) {
    return undefined
  }

  const token = process.env.UPLOADTHING_TOKEN
  if (!token) {
    return localPath
  }

  try {
    const abs = path.join(seedRoot, "public", localPath.replace(/^\//, ""))
    const bytes = await readFile(abs)
    const utapi = new UTApi({ token })
    const file = new UTFile([bytes], path.basename(abs), {
      type: "image/jpeg",
      customId: `store-avatar-${slug}`,
    })
    const result = await utapi.uploadFiles(file)
    if (result.error || !result.data) {
      console.warn(
        `avatar ${slug}: ${result.error?.message ?? "upload failed"}; using ${localPath}`,
      )
      return localPath
    }
    return result.data.ufsUrl ?? result.data.url ?? localPath
  } catch (error) {
    console.warn(`avatar ${slug}: ${String(error)}; using ${localPath}`)
    return localPath
  }
}

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return base || "mix"
}

const defaultPayout = DEFAULT_PAYOUT

/** Known-good UploadThing mix photos used when a recipe has no image. */
const FALLBACK_MIX_IMAGES = [
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVtgyN2fjhPC1jWT5JZxHasNlGuXi0cI27rnYM",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVghxNua1vtm53EkAsJ9p7ZTexMcWzihDfCOQ4",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVN83SQ5BHIE1UGt6vXVouYQjscyk0znMhgqLD",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV4ofm3uGN97C6bd510slMQyJ2zxEOPFfWckDm",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVIccKTDvOPHphkWnQsTc5vMaerGgBzlwtjKq8",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVvNFNcVxhRAXQtbra1qf9Ipc4NUJoOsdlV7m3",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVFWUplU93LwOMtnY0bdrBzSmP7UIGpajHqxh6",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVHcckDajo8pNMQySsK73wGkPZX1O4r6FcHjmU",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVSBEq1T0eiQ4VhvbBL7Rq12ty5JA8OUMkWmKT",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVnkFj1m6VxJQzo7iSrbYTnUBFG2kEZ6RcDpHu",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV0iyIlfRspuThUS6BW71fctCQkRY04oqmH9z2",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV3OOGEjfbUkVzFltDWMpJdH8iYZ1IgX5EPw0s",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVLDjGO0SocIa4hJXAqUO3zrTem0f7MBi1NGkQ",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVBUdFM4Z6UVIkcEL4Neo5qiw9zHpgWxM2tdyY",
  "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVWtvtX8keso2nwmWvfR5T0QEazN6j7qlUtVL8",
] as const

function pickMixImage(seed: string, preferred?: string) {
  const trimmed = preferred?.trim() ?? ""
  if (trimmed) {
    return trimmed
  }
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return FALLBACK_MIX_IMAGES[hash % FALLBACK_MIX_IMAGES.length]!
}

function imageMedia(url: string) {
  return [{ type: "image" as const, url }]
}

const stores = [
  {
    slug: "afterglow",
    email: "afterglow@hixy.local",
    password: "afterglow1",
    name: shop.name,
    handle: shop.handle,
    bio: "Ice cream, smoothies, and a few coffees.",
    followers: shop.followers,
    following: shop.following,
    ...defaultPayout,
    recipes,
  },
  {
    slug: "moonbeam",
    email: "moonbeam@hixy.local",
    password: "moonbeam1",
    name: "Moonbeam",
    handle: "@moonbeam.cup",
    bio: "Matcha, oat foam, and late-night soft serve.",
    followers: "840",
    following: 42,
    ...defaultPayout,
    recipes: [
      {
        name: "Hojicha cloud",
        kind: "Soft serve",
        slug: "moonbeam-hojicha-cloud",
        price: "$5.50",
        image: "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVnkFj1m6VxJQzo7iSrbYTnUBFG2kEZ6RcDpHu",
        description: "Toasted hojicha soft serve with oat foam.",
        ingredients: ["Hojicha", "Oat milk", "Sugar"],
        preparation: ["Churn soft serve", "Top with oat foam"],
        tags: ["Matcha", "Soft serve"],
        available: true,
        house: true,
      },
      {
        name: "Yuzu night float",
        kind: "Float",
        slug: "moonbeam-yuzu-night-float",
        price: "$6.00",
        image: "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV0iyIlfRspuThUS6BW71fctCQkRY04oqmH9z2",
        description: "Yuzu soda over vanilla soft serve.",
        ingredients: ["Yuzu soda", "Vanilla soft serve"],
        preparation: ["Scoop soft serve", "Pour yuzu soda"],
        tags: ["Float", "Yuzu"],
        available: true,
        house: true,
      },
    ],
  },
  {
    slug: "velvet-cone",
    email: "velvetcone@hixy.local",
    password: "velvetcone1",
    name: "Velvet Cone",
    handle: "@velvet.cone",
    bio: "Small-batch cones, roasted nuts, and warm toppings.",
    followers: "2.1k",
    following: 63,
    ...defaultPayout,
    recipes: [
      {
        name: "Black sesame cone",
        kind: "Ice cream",
        slug: "velvet-black-sesame-cone",
        price: "$6.50",
        image: "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV3OOGEjfbUkVzFltDWMpJdH8iYZ1IgX5EPw0s",
        description: "Black sesame ice cream in a charcoal cone.",
        ingredients: ["Black sesame", "Cream", "Charcoal cone"],
        preparation: ["Scoop into cone", "Dust with sesame"],
        tags: ["Cone", "Sesame"],
        available: true,
        house: true,
      },
      {
        name: "Warm pistachio drizzle",
        kind: "Ice cream",
        slug: "velvet-warm-pistachio-drizzle",
        price: "$7.00",
        image: "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVLDjGO0SocIa4hJXAqUO3zrTem0f7MBi1NGkQ",
        description: "Pistachio ice cream finished with warm honey.",
        ingredients: ["Pistachio ice cream", "Honey", "Salt"],
        preparation: ["Scoop", "Warm honey", "Drizzle"],
        tags: ["Pistachio", "House"],
        available: true,
        house: true,
      },
    ],
  },
  {
    slug: "el-moro",
    email: "elmoro@hixy.local",
    password: "elmoro1",
    name: "El Moro",
    handle: "@elmoro.churro",
    bio: "Churros and chocolate since 1935 — Centro Histórico classic, now on Hixy.",
    followers: "48k",
    following: 12,
    phone: "5555120896",
    city: "Ciudad de México",
    state: "CDMX",
    country: "México",
    locale: "es",
    image: "/stores/el-moro.jpg",
    ...defaultPayout,
    recipes: [
      {
        name: "Churro clásico",
        kind: "Churro",
        slug: "el-moro-churro-clasico",
        price: "$45",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVvNFNcVxhRAXQtbra1qf9Ipc4NUJoOsdlV7m3",
        description:
          "Pipe of hot dough fried until crisp, rolled in cinnamon sugar. The Centro order since forever.",
        ingredients: [
          "Flour",
          "Water",
          "Salt",
          "Cinnamon",
          "Cane sugar",
          "Oil",
        ],
        preparation: [
          "Pipe the dough into hot oil.",
          "Fry until golden and hollow inside.",
          "Toss in cinnamon sugar and serve hot.",
        ],
        tags: ["Churro", "Clásico", "House"],
        variants: [
          { name: "Sencillo", price: "45.00" },
          { name: "Orden (3)", price: "120.00" },
          { name: "Media docena", price: "220.00" },
        ],
        extras: [
          { name: "Dip de cajeta", price: "15.00" },
          { name: "Dip de chocolate", price: "15.00" },
          { name: "Azúcar extra", price: "0.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Chocolate español",
        kind: "Drink",
        slug: "el-moro-chocolate-espanol",
        price: "$55",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVHcckDajo8pNMQySsK73wGkPZX1O4r6FcHjmU",
        description:
          "Thick drinking chocolate meant for dipping churros — dense, bitter-sweet, and hot.",
        ingredients: ["Cacao", "Milk", "Sugar", "Cinnamon"],
        preparation: [
          "Melt cacao into warm milk.",
          "Whisk until thick enough to coat a spoon.",
          "Pour into a cup and serve with churros.",
        ],
        tags: ["Chocolate", "Drink", "House"],
        variants: [
          { name: "Chico", price: "55.00" },
          { name: "Grande", price: "75.00" },
        ],
        extras: [
          { name: "Extra espeso", price: "10.00" },
          { name: "Canela extra", price: "0.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Churro relleno de cajeta",
        kind: "Churro",
        slug: "el-moro-churro-cajeta",
        price: "$65",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVLDjGO0SocIa4hJXAqUO3zrTem0f7MBi1NGkQ",
        description:
          "Crisp churro filled with goat-milk cajeta, finished with a light sugar dust.",
        ingredients: ["Churro dough", "Cajeta", "Sugar", "Cinnamon"],
        preparation: [
          "Fry the churro hollow.",
          "Pipe warm cajeta into the center.",
          "Dust with sugar and serve.",
        ],
        tags: ["Churro", "Cajeta", "House"],
        variants: [
          { name: "Sencillo", price: "65.00" },
          { name: "Orden (3)", price: "180.00" },
        ],
        extras: [
          { name: "Más cajeta", price: "20.00" },
          { name: "Nuez picada", price: "15.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Churro relleno de chocolate",
        kind: "Churro",
        slug: "el-moro-churro-chocolate",
        price: "$65",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVHcckDajo8pNMQySsK73wGkPZX1O4r6FcHjmU",
        description:
          "Hollow churro piped with warm dark chocolate cream.",
        ingredients: ["Churro dough", "Dark chocolate", "Cream", "Sugar"],
        preparation: [
          "Fry the churro hollow.",
          "Pipe chocolate cream into the center.",
          "Dust lightly and serve hot.",
        ],
        tags: ["Churro", "Chocolate", "House"],
        variants: [
          { name: "Sencillo", price: "65.00" },
          { name: "Orden (3)", price: "180.00" },
        ],
        extras: [
          { name: "Dip de cajeta", price: "15.00" },
          { name: "Más chocolate", price: "20.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Combo churros y chocolate",
        kind: "Combo",
        slug: "el-moro-combo-churros-chocolate",
        price: "$110",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVvNFNcVxhRAXQtbra1qf9Ipc4NUJoOsdlV7m3",
        description:
          "Three classic churros with a cup of Spanish chocolate for dipping.",
        ingredients: ["Churros", "Chocolate español", "Cinnamon sugar"],
        preparation: [
          "Fry three classic churros.",
          "Pour a chico chocolate.",
          "Serve together for dipping.",
        ],
        tags: ["Combo", "Churro", "Chocolate"],
        variants: [
          { name: "Chico", price: "110.00" },
          { name: "Grande", price: "150.00" },
        ],
        extras: [
          { name: "Churro de cajeta extra", price: "65.00" },
          { name: "Sin azúcar en churros", price: "0.00" },
        ],
        available: true,
        house: true,
      },
    ],
  },
  {
    slug: "roxy",
    email: "roxy@hixy.local",
    password: "roxy1",
    name: "Nevería Roxy",
    handle: "@roxy.nieve",
    bio: "Helados and nieves since 1946 — Condesa scoops, family recipes.",
    followers: "12k",
    following: 28,
    phone: "5552861258",
    city: "Ciudad de México",
    state: "CDMX",
    country: "México",
    locale: "es",
    image: "/stores/roxy.jpg",
    ...defaultPayout,
    recipes: [
      {
        name: "Nieve de limón",
        kind: "Nieve",
        slug: "roxy-nieve-limon",
        price: "$50",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV0iyIlfRspuThUS6BW71fctCQkRY04oqmH9z2",
        description:
          "Water-based lemon ice — bright, tart, and the flavor that started it all on the Cine Roxy porch.",
        ingredients: ["Lemon juice", "Water", "Sugar", "Lemon zest"],
        preparation: [
          "Mix lemon juice, zest, sugar, and water.",
          "Freeze while churning until light and icy.",
          "Scoop and serve.",
        ],
        tags: ["Nieve", "Limón", "House"],
        variants: [
          { name: "Cono", price: "50.00" },
          { name: "Vaso chico", price: "55.00" },
          { name: "Vaso grande", price: "70.00" },
        ],
        extras: [
          { name: "Chamoy", price: "15.00" },
          { name: "Tajín", price: "10.00" },
          { name: "Galleta", price: "12.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Helado de mamey",
        kind: "Ice cream",
        slug: "roxy-helado-mamey",
        price: "$60",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVnkFj1m6VxJQzo7iSrbYTnUBFG2kEZ6RcDpHu",
        description:
          "Creamy mamey ice cream — soft orange flesh, milk base, and a quiet sweetness.",
        ingredients: ["Mamey", "Milk", "Cream", "Sugar"],
        preparation: [
          "Blend ripe mamey into a milk and cream base.",
          "Sweeten and chill.",
          "Churn until dense and scoopable.",
        ],
        tags: ["Helado", "Mamey", "House"],
        variants: [
          { name: "Cono", price: "60.00" },
          { name: "Vaso chico", price: "65.00" },
          { name: "Vaso grande", price: "85.00" },
        ],
        extras: [
          { name: "Nuez", price: "15.00" },
          { name: "Crema batida", price: "12.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Helado de cajeta",
        kind: "Ice cream",
        slug: "roxy-helado-cajeta",
        price: "$60",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV3OOGEjfbUkVzFltDWMpJdH8iYZ1IgX5EPw0s",
        description:
          "Milk ice cream swirled with burnt-sugar cajeta — sticky ribbons in every scoop.",
        ingredients: ["Milk", "Cream", "Cajeta", "Sugar"],
        preparation: [
          "Cook a sweet cream base.",
          "Churn, then fold warm cajeta through.",
          "Freeze firm and scoop.",
        ],
        tags: ["Helado", "Cajeta", "House"],
        variants: [
          { name: "Cono", price: "60.00" },
          { name: "Vaso chico", price: "65.00" },
          { name: "Vaso grande", price: "85.00" },
        ],
        extras: [
          { name: "Cajeta extra", price: "18.00" },
          { name: "Nuez", price: "15.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Helado de vainilla",
        kind: "Ice cream",
        slug: "roxy-helado-vainilla",
        price: "$55",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVWtvtX8keso2nwmWvfR5T0QEazN6j7qlUtVL8",
        description:
          "Classic vanilla bean ice cream — the Condesa scoop for sundaes and plain cones.",
        ingredients: ["Milk", "Cream", "Sugar", "Vanilla bean"],
        preparation: [
          "Infuse cream with vanilla.",
          "Cook custard base and chill.",
          "Churn until smooth.",
        ],
        tags: ["Helado", "Vainilla", "House"],
        variants: [
          { name: "Cono", price: "55.00" },
          { name: "Vaso chico", price: "60.00" },
          { name: "Vaso grande", price: "80.00" },
        ],
        extras: [
          { name: "Salsa de chocolate", price: "15.00" },
          { name: "Cajeta", price: "18.00" },
          { name: "Galleta", price: "12.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Banana split Roxy",
        kind: "Sundae",
        slug: "roxy-banana-split",
        price: "$120",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVnkFj1m6VxJQzo7iSrbYTnUBFG2kEZ6RcDpHu",
        description:
          "Split banana with three scoops — vainilla, mamey, and cajeta — plus cream and toppings.",
        ingredients: [
          "Banana",
          "Vanilla ice cream",
          "Mamey ice cream",
          "Cajeta ice cream",
          "Cream",
        ],
        preparation: [
          "Halve the banana in a boat.",
          "Add three scoops.",
          "Top with cream and sauces.",
        ],
        tags: ["Sundae", "Banana", "House"],
        variants: [
          { name: "Clásico", price: "120.00" },
          { name: "Para compartir", price: "190.00" },
        ],
        extras: [
          { name: "Cereza", price: "8.00" },
          { name: "Nuez extra", price: "15.00" },
          { name: "Sin crema batida", price: "0.00" },
        ],
        available: true,
        house: true,
      },
    ],
  },
  {
    slug: "michoacana",
    email: "michoacana@hixy.local",
    password: "michoacana1",
    name: "La Michoacana",
    handle: "@michoacana.nieve",
    bio: "Paletas, nieves, and fruit cups — the corner-shop Michoacán tradition.",
    followers: "9.4k",
    following: 19,
    phone: "5555337788",
    city: "Ciudad de México",
    state: "CDMX",
    country: "México",
    locale: "es",
    image: "/stores/michoacana.jpg",
    ...defaultPayout,
    recipes: [
      {
        name: "Paleta de mango con chile",
        kind: "Paleta",
        slug: "michoacana-paleta-mango-chile",
        price: "$35",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVFWUplU93LwOMtnY0bdrBzSmP7UIGpajHqxh6",
        description:
          "Ripe mango ice on a stick, finished with chile and a pinch of salt.",
        ingredients: ["Mango", "Sugar", "Chile powder", "Salt", "Lime"],
        preparation: [
          "Purée mango with sugar and lime.",
          "Pour into molds and freeze.",
          "Dust with chile and salt before serving.",
        ],
        tags: ["Paleta", "Mango", "Chile"],
        variants: [
          { name: "Natural", price: "35.00" },
          { name: "Con chile", price: "38.00" },
          { name: "Cubierta de chocolate", price: "45.00" },
        ],
        extras: [
          { name: "Más chile", price: "5.00" },
          { name: "Limón extra", price: "0.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Nieve de guanábana",
        kind: "Nieve",
        slug: "michoacana-nieve-guanabana",
        price: "$45",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVBUdFM4Z6UVIkcEL4Neo5qiw9zHpgWxM2tdyY",
        description:
          "Light guanábana water ice — floral, creamy fruit without the heavy dairy.",
        ingredients: ["Guanábana pulp", "Water", "Sugar", "Lime"],
        preparation: [
          "Strain guanábana pulp.",
          "Sweeten with sugar water and a touch of lime.",
          "Churn until soft and icy.",
        ],
        tags: ["Nieve", "Guanábana", "House"],
        variants: [
          { name: "Cono", price: "45.00" },
          { name: "Vaso chico", price: "50.00" },
          { name: "Vaso grande", price: "65.00" },
        ],
        extras: [
          { name: "Leche condensada", price: "12.00" },
          { name: "Galleta", price: "10.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Vaso de fresas con crema",
        kind: "Cup",
        slug: "michoacana-fresas-con-crema",
        price: "$55",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVWtvtX8keso2nwmWvfR5T0QEazN6j7qlUtVL8",
        description:
          "Chopped strawberries under sweet cream — the afternoon cup from every corner nevería.",
        ingredients: ["Strawberries", "Sweet cream", "Sugar", "Vanilla"],
        preparation: [
          "Macerate strawberries with sugar.",
          "Whip or pour sweet cream over the fruit.",
          "Serve cold in a cup.",
        ],
        tags: ["Cup", "Strawberry", "Cream"],
        variants: [
          { name: "Chico", price: "55.00" },
          { name: "Grande", price: "75.00" },
        ],
        extras: [
          { name: "Granola", price: "15.00" },
          { name: "Leche condensada", price: "12.00" },
          { name: "Sin crema", price: "0.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Paleta de coco",
        kind: "Paleta",
        slug: "michoacana-paleta-coco",
        price: "$35",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV0iyIlfRspuThUS6BW71fctCQkRY04oqmH9z2",
        description:
          "Creamy coconut ice pop — shredded coconut in a milk base.",
        ingredients: ["Coconut milk", "Shredded coconut", "Sugar", "Milk"],
        preparation: [
          "Blend coconut milk with sugar.",
          "Fold in shredded coconut.",
          "Freeze in molds.",
        ],
        tags: ["Paleta", "Coco", "House"],
        variants: [
          { name: "Natural", price: "35.00" },
          { name: "Con chocolate", price: "45.00" },
        ],
        extras: [
          { name: "Coco rallado extra", price: "8.00" },
          { name: "Chile", price: "5.00" },
        ],
        available: true,
        house: true,
      },
      {
        name: "Esquimal de vainilla",
        kind: "Paleta",
        slug: "michoacana-esquimal-vainilla",
        price: "$40",
        image:
          "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkV3OOGEjfbUkVzFltDWMpJdH8iYZ1IgX5EPw0s",
        description:
          "Vanilla ice cream bar dipped in chocolate — the classic esquimal stick.",
        ingredients: ["Vanilla ice cream", "Chocolate coating", "Stick"],
        preparation: [
          "Mold vanilla ice cream on a stick.",
          "Freeze firm.",
          "Dip in chocolate and set.",
        ],
        tags: ["Esquimal", "Vainilla", "Chocolate"],
        variants: [
          { name: "Clásico", price: "40.00" },
          { name: "Con almendra", price: "48.00" },
        ],
        extras: [
          { name: "Chocolate extra", price: "10.00" },
          { name: "Sin cobertura", price: "0.00" },
        ],
        available: true,
        house: true,
      },
    ],
  },
] as const

async function seedStore(entry: (typeof stores)[number]) {
  const passwordHash = await hash(entry.password, 10)
  const phone = "phone" in entry ? entry.phone : undefined
  const city = "city" in entry ? entry.city : undefined
  const state = "state" in entry ? entry.state : undefined
  const country = "country" in entry ? entry.country : undefined
  const locale = "locale" in entry ? entry.locale : undefined
  const localImage = "image" in entry ? entry.image : undefined
  const image = await resolveOwnerImage(localImage, entry.slug)

  const owner = await db.user.upsert({
    where: { email: entry.email },
    update: {
      name: entry.name,
      passwordHash,
      isStore: true,
      ...(image !== undefined ? { image } : {}),
      ...(phone !== undefined ? { phone, countryCode: "+52" } : {}),
      ...(city !== undefined ? { city } : {}),
      ...(state !== undefined ? { state } : {}),
      ...(country !== undefined ? { country } : {}),
      ...(locale !== undefined ? { locale } : {}),
      profileReady: true,
    },
    create: {
      email: entry.email,
      name: entry.name,
      passwordHash,
      isStore: true,
      ...(image !== undefined ? { image } : {}),
      ...(phone !== undefined ? { phone, countryCode: "+52" } : {}),
      ...(city !== undefined ? { city } : {}),
      ...(state !== undefined ? { state } : {}),
      ...(country !== undefined ? { country } : {}),
      ...(locale !== undefined ? { locale } : {}),
      profileReady: true,
    },
  })

  const store = await db.store.upsert({
    where: { slug: entry.slug },
    update: {
      name: entry.name,
      handle: entry.handle,
      bio: entry.bio,
      followers: entry.followers,
      following: entry.following,
      payoutName: entry.payoutName,
      payoutClabe: entry.payoutClabe,
      ownerId: owner.id,
      ...(phone !== undefined ? { phone, countryCode: "+52" } : {}),
      ...(city !== undefined ? { city } : {}),
      ...(state !== undefined ? { state } : {}),
      ...(country !== undefined ? { country } : {}),
      ...(locale !== undefined ? { locale } : {}),
    },
    create: {
      slug: entry.slug,
      name: entry.name,
      handle: entry.handle,
      bio: entry.bio,
      followers: entry.followers,
      following: entry.following,
      payoutName: entry.payoutName,
      payoutClabe: entry.payoutClabe,
      ownerId: owner.id,
      ...(phone !== undefined ? { phone, countryCode: "+52" } : {}),
      ...(city !== undefined ? { city } : {}),
      ...(state !== undefined ? { state } : {}),
      ...(country !== undefined ? { country } : {}),
      ...(locale !== undefined ? { locale } : {}),
    },
  })

  for (const [position, recipe] of entry.recipes.entries()) {
    const slug = recipe.slug ?? slugify(recipe.name)
    const variants =
      "variants" in recipe && Array.isArray(recipe.variants)
        ? (recipe.variants.map((variant) => ({
            name: variant.name,
            price: variant.price,
          })) as MixVariant[])
        : ([] as MixVariant[])
    const extras =
      "extras" in recipe && Array.isArray(recipe.extras)
        ? (recipe.extras.map((extra) => ({
            name: extra.name,
            price: extra.price,
          })) as MixExtra[])
        : ([] as MixExtra[])
    const image = pickMixImage(slug, recipe.image)
    const media = imageMedia(image)
    const price =
      variants.length > 0
        ? priceDisplayFromVariants(variants, recipe.price)
        : recipe.price
    const data = {
      name: recipe.name,
      kind: recipe.kind,
      price,
      image,
      media,
      variants,
      extras,
      description: recipe.description ?? "",
      ingredients: recipe.ingredients ?? [],
      preparation: recipe.preparation ?? [],
      tags: recipe.tags ?? [],
      available: recipe.available ?? true,
      house: recipe.house ?? false,
      position,
      storeId: store.id,
      authorId: owner.id,
    }

    await db.mix.upsert({
      where: { slug },
      update: data,
      create: { slug, ...data },
    })
  }

  return {
    store: entry.name,
    storeId: store.id,
    email: entry.email,
    password: entry.password,
  }
}

const customers = [
  {
    slug: "mina",
    email: "mina@hixy.local",
    password: "mina12345",
    name: "Mina",
    handle: "@mina",
    bio: "Home mixes and weekend floats.",
    followers: "128",
    following: 14,
  },
  {
    slug: "joel",
    email: "joel@hixy.local",
    password: "joel12345",
    name: "Joel",
    handle: "@joel",
    bio: "Coffee first, then soft serve.",
    followers: "64",
    following: 9,
  },
  {
    slug: "rio",
    email: "rio@hixy.local",
    password: "rio12345",
    name: "Rio",
    handle: "@rio",
    bio: "Trying every cone in town.",
    followers: "41",
    following: 22,
  },
] as const

async function seedCustomer(entry: (typeof customers)[number]) {
  const passwordHash = await hash(entry.password, 10)

  const owner = await db.user.upsert({
    where: { email: entry.email },
    update: {
      name: entry.name,
      passwordHash,
      isStore: false,
    },
    create: {
      email: entry.email,
      name: entry.name,
      passwordHash,
      isStore: false,
    },
  })

  await db.store.upsert({
    where: { slug: entry.slug },
    update: {
      name: entry.name,
      handle: entry.handle,
      bio: entry.bio,
      followers: entry.followers,
      following: entry.following,
      ownerId: owner.id,
    },
    create: {
      slug: entry.slug,
      name: entry.name,
      handle: entry.handle,
      bio: entry.bio,
      followers: entry.followers,
      following: entry.following,
      ownerId: owner.id,
    },
  })

  return {
    id: owner.id,
    name: entry.name,
    email: entry.email,
    password: entry.password,
  }
}

const guestMixes = [
  {
    slug: "mina-lavender-cream-float",
    name: "Lavender cream float",
    kind: "Float",
    price: "$6.25",
    image: "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVBUdFM4Z6UVIkcEL4Neo5qiw9zHpgWxM2tdyY",
    description: "Lavender soda over vanilla soft serve, finished with cream.",
    ingredients: ["Lavender soda", "Vanilla soft serve", "Cream"],
    preparation: ["Scoop soft serve", "Pour lavender soda", "Float cream"],
    tags: ["Float", "Lavender"],
    available: true,
    house: false,
  },
  {
    slug: "mina-honey-cardamom-shake",
    name: "Honey cardamom shake",
    kind: "Shake",
    price: "$6.75",
    image: "https://n1p5950t7g.ufs.sh/f/36t4cSJfbUkVWtvtX8keso2nwmWvfR5T0QEazN6j7qlUtVL8",
    description: "Soft serve blended with honey and warm cardamom.",
    ingredients: ["Vanilla soft serve", "Honey", "Cardamom", "Milk"],
    preparation: ["Blend soft serve and milk", "Add honey and cardamom", "Serve cold"],
    tags: ["Shake", "Honey"],
    available: true,
    house: false,
  },
] as const

async function seedGuestMixes(authorId: string, storeId: string) {
  const lowest = await db.mix.aggregate({
    where: { storeId },
    _min: { position: true },
  })
  let position =
    lowest._min.position == null ? -1 : lowest._min.position - 1

  const created = []
  for (const mix of guestMixes) {
    const image = pickMixImage(mix.slug, mix.image)
    const data = {
      name: mix.name,
      kind: mix.kind,
      price: mix.price,
      image,
      media: imageMedia(image),
      description: mix.description,
      ingredients: [...mix.ingredients],
      preparation: [...mix.preparation],
      tags: [...mix.tags],
      available: mix.available,
      house: mix.house,
      position,
      storeId,
      authorId,
    }
    position -= 1

    await db.mix.upsert({
      where: { slug: mix.slug },
      update: data,
      create: { slug: mix.slug, ...data },
    })
    created.push({ slug: mix.slug, name: mix.name })
  }

  return created
}

/** Fill any leftover mixes (manual creates, old seed rows) that still lack a photo. */
async function ensureEveryMixHasImage() {
  const rows = await db.mix.findMany({
    select: { id: true, slug: true, image: true, media: true },
  })

  let filled = 0
  for (const row of rows) {
    const image = String(row.image ?? "").trim()
    const media = Array.isArray(row.media) ? row.media : []
    const mediaOk = media.some(
      (item) =>
        item &&
        typeof item === "object" &&
        "url" in item &&
        typeof (item as { url?: unknown }).url === "string" &&
        String((item as { url: string }).url).trim().length > 0,
    )

    if (image && mediaOk) {
      continue
    }

    const nextImage = pickMixImage(row.slug, image || undefined)
    await db.mix.update({
      where: { id: row.id },
      data: {
        image: nextImage,
        media: imageMedia(nextImage),
      },
    })
    filled += 1
  }

  return filled
}

async function main() {
  const createdStores = []
  for (const entry of stores) {
    createdStores.push(await seedStore(entry))
  }

  const createdCustomers = []
  for (const entry of customers) {
    createdCustomers.push(await seedCustomer(entry))
  }

  const afterglow = createdStores.find((store) => store.store === "Afterglow")
  const mina = createdCustomers.find((customer) => customer.name === "Mina")
  const guestAuthored =
    afterglow && mina
      ? await seedGuestMixes(mina.id, afterglow.storeId)
      : []

  const imagesFilled = await ensureEveryMixHasImage()

  console.log(
    JSON.stringify(
      {
        stores: createdStores,
        customers: createdCustomers,
        guestAuthored,
        imagesFilled,
      },
      null,
      2,
    ),
  )
}

main()
  .then(async () => {
    await db.$disconnect()
  })
  .catch(async (error: unknown) => {
    console.error(error)
    await db.$disconnect()
    process.exit(1)
  })
