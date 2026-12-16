import { type Metadata } from "next";

import {
  BusinessPanel,
  CustomerPanel,
} from "~/app/_components/landing-sections";
import {
  LandingShell,
  type LandingAudience,
} from "~/app/_components/landing-shell";
import { auth } from "~/server/auth";

const title = "Hixy: ordena, paga y cobra sin filas";
const description =
  "Tu negocio en @hixy, con cobros por CoDi y Pey. Y para ti: ordena y paga desde tu mesa, o divide la cuenta.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, locale: "es_MX", type: "website" },
};

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ para?: string | string[] }>;
}) {
  const [{ para }, session] = await Promise.all([searchParams, auth()]);
  const audience: LandingAudience =
    para === "clientes" ? "clientes" : "negocios";

  return (
    <LandingShell
      initialAudience={audience}
      signedIn={Boolean(session?.user)}
      business={<BusinessPanel />}
      customer={<CustomerPanel />}
    />
  );
}
