import { cartRouter } from "~/server/api/routers/cart";
import { checkoutRouter } from "~/server/api/routers/checkout";
import { mixRouter } from "~/server/api/routers/mix";
import { postRouter } from "~/server/api/routers/post";
import { searchRouter } from "~/server/api/routers/search";
import { storeRouter } from "~/server/api/routers/store";
import { userRouter } from "~/server/api/routers/user";
import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  post: postRouter,
  user: userRouter,
  store: storeRouter,
  mix: mixRouter,
  checkout: checkoutRouter,
  cart: cartRouter,
  search: searchRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.post.all();
 *       ^? Post[]
 */
export const createCaller = createCallerFactory(appRouter);
