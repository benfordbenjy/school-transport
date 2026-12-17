import { SkeletonBlock, SkeletonKpiCard } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading...">
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-48" />
        <SkeletonBlock className="h-4 w-64" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <SkeletonKpiCard key={index} />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <SkeletonKpiCard key={`term-${index}`} />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-lg border border-line bg-card lg:col-span-2">
          <div className="border-b border-line px-4 py-4 md:px-5">
            <SkeletonBlock className="h-4 w-36" />
            <SkeletonBlock className="mt-2 h-3 w-48" />
          </div>
          <div className="divide-y divide-line">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="flex items-center gap-3 px-4 py-4 md:px-5"
              >
                <SkeletonBlock className="h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <SkeletonBlock className="h-4 w-32" />
                  <SkeletonBlock className="h-3 w-44" />
                </div>
                <SkeletonBlock className="h-8 w-20" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-card p-4">
            <SkeletonBlock className="h-4 w-28" />
            <SkeletonBlock className="mt-3 h-12 w-full" />
            <SkeletonBlock className="mt-2 h-12 w-full" />
            <SkeletonBlock className="mt-2 h-12 w-full" />
          </div>
          <div className="rounded-lg border border-line bg-card p-4">
            <SkeletonBlock className="h-4 w-24" />
            <SkeletonBlock className="mt-2 h-3 w-40" />
          </div>
        </div>
      </div>
    </div>
  );
}
