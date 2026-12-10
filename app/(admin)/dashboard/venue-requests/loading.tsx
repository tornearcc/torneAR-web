import { PageHeaderSkeleton, Skeleton } from "@/components/ui/Skeleton";

/** Tarjetas de pedidos: título, datos y acciones. */
export default function VenueRequestsLoading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeaderSkeleton />
      <div className="flex flex-col gap-6">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
    </div>
  );
}
