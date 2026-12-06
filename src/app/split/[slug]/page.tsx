import { SplitBillPage } from "~/app/_components/split-bill-page"
import { auth } from "~/server/auth"
import { redirect } from "next/navigation"

type SplitPageProps = {
  params: Promise<{ slug: string }>
}

export default async function SplitPage({ params }: SplitPageProps) {
  const { slug } = await params
  const session = await auth()

  if (!session?.user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/split/${slug}`)}`)
  }

  return <SplitBillPage storeSlug={slug} />
}
