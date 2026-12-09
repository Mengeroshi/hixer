import { OperationSuccess } from "~/app/_components/operation-success"

export default async function OperationSuccessPage({
  params,
}: {
  params: Promise<{ orderId: string }>
}) {
  const { orderId } = await params
  return <OperationSuccess orderId={orderId} />
}
