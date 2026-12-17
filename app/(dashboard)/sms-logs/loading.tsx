import {
  SkeletonBlock,
  SkeletonCardList,
} from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading...">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <SkeletonBlock className="h-7 w-32" />
          <SkeletonBlock className="h-4 w-64" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-10 w-36" />
          <SkeletonBlock className="h-10 w-24" />
        </div>
      </div>
      <div className="rounded-lg border border-line bg-card p-3">
        <div className="flex items-center justify-between gap-2">
          <SkeletonBlock className="h-3 w-28" />
          <SkeletonBlock className="h-3 w-32" />
        </div>
        <SkeletonBlock className="mt-2 h-2 w-full rounded-full" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="rounded-lg border border-line bg-card p-3"
          >
            <SkeletonBlock className="h-3 w-16" />
            <SkeletonBlock className="mt-2 h-6 w-10" />
          </div>
        ))}
      </div>
      <SkeletonCardList count={3} />
    </div>
  );
}
