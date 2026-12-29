import { PageHeaderSkeleton, Skeleton } from "@/components/ui/Skeleton";

export default function JourneyLoading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeaderSkeleton />
      <div className="grid gap-12 xl:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-lg" />)}
      </div>
    </div>
  );
}
