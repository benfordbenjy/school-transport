import { PickupView } from "@/components/pickup/pickup-view";

export default async function PickupPage({
  params,
}: {
  params: Promise<{ routeId: string }>;
}) {
  const { routeId } = await params;
  return <PickupView routeId={routeId} />;
}
