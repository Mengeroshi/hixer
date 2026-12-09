import { PaymentRedirect } from "~/app/_components/payment-redirect"

export default async function PaymentRedirectPage({
  params,
}: {
  params: Promise<{ transactionId: string }>
}) {
  const { transactionId } = await params
  return <PaymentRedirect transactionId={transactionId} />
}
