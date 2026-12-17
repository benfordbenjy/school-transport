import { SkeletonBlock, SkeletonTableRow } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading...">
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-52" />
        <SkeletonBlock className="h-4 w-72" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div
            key={index}
            className="rounded-lg border border-line bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-7 w-7" />
            </div>
            <SkeletonBlock className="mt-2 h-7 w-16" />
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-line bg-card">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 md:flex-row md:items-center md:justify-between">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="h-10 w-full md:w-64" />
        </div>
        {[0, 1, 2, 3].map((index) => (
          <SkeletonTableRow key={index} columns={7} />
        ))}
      </div>
    </div>
  );
}
