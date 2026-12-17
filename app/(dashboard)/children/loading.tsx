import {
  SkeletonBlock,
  SkeletonCardList,
  SkeletonTableRow,
} from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading...">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <SkeletonBlock className="h-7 w-32" />
          <SkeletonBlock className="h-4 w-56" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-10 w-28" />
          <SkeletonBlock className="h-10 w-32" />
        </div>
      </div>
      <div className="space-y-3">
        <SkeletonBlock className="h-12 w-full" />
        <div className="flex flex-wrap gap-2">
          <SkeletonBlock className="h-10 w-16 rounded-full" />
          <SkeletonBlock className="h-10 w-20 rounded-full" />
          <SkeletonBlock className="h-10 w-16 rounded-full" />
          <SkeletonBlock className="h-10 w-20 rounded-full" />
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-line bg-card">
        <div className="hidden md:block">
          {[0, 1, 2, 3, 4].map((index) => (
            <SkeletonTableRow key={index} columns={6} />
          ))}
        </div>
        <div className="p-4 md:hidden">
          <SkeletonCardList count={3} />
        </div>
      </div>
    </div>
  );
}
