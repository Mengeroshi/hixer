import { TRPCError } from "@trpc/server";

import { type StartPhone } from "~/lib/phone";
import { type db } from "~/server/db";

type Database = typeof db;

export async function assertPhoneAvailable(
  database: Database,
  phone: StartPhone,
  except: { userId?: string; storeId?: string },
) {
  const [user, store] = await Promise.all([
    database.user.findFirst({
      where: {
        phone: phone.phone,
        countryCode: phone.countryCode,
        ...(except.userId ? { NOT: { id: except.userId } } : {}),
      },
      select: { id: true },
    }),
    database.store.findFirst({
      where: {
        phone: phone.phone,
        countryCode: phone.countryCode,
        ...(except.storeId ? { NOT: { id: except.storeId } } : {}),
      },
      select: { id: true },
    }),
  ]);

  if (user || store) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "Ese teléfono ya existe.",
    });
  }
}
