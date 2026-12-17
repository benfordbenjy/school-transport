import { SkeletonBlock, SkeletonTableRow } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading...">
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-32" />
        <SkeletonBlock className="h-4 w-72" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="rounded-lg border border-line bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-7 w-7" />
            </div>
            <SkeletonBlock className="mt-2 h-7 w-20" />
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-line bg-card">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="h-5 w-8 rounded-full" />
        </div>
        {[0, 1, 2, 3].map((index) => (
          <SkeletonTableRow key={index} columns={6} />
        ))}
      </div>
    </div>
  );
}
