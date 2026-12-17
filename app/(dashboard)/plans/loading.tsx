import {
  SkeletonBlock,
  SkeletonProgressBar,
} from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading...">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <SkeletonBlock className="h-7 w-40" />
          <SkeletonBlock className="h-4 w-64" />
        </div>
        <SkeletonBlock className="h-12 w-44 rounded-full" />
      </div>
      <div className="rounded-lg border border-line bg-card p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-40" />
            <SkeletonBlock className="h-6 w-32" />
            <SkeletonBlock className="h-4 w-24" />
          </div>
          <SkeletonBlock className="h-6 w-24 rounded-full" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <SkeletonProgressBar key={index} />
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="rounded-lg border border-line bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <SkeletonBlock className="h-4 w-24" />
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
            <SkeletonBlock className="mt-3 h-7 w-28" />
            <div className="mt-3 space-y-1.5">
              <SkeletonBlock className="h-3 w-32" />
              <SkeletonBlock className="h-3 w-28" />
              <SkeletonBlock className="h-3 w-36" />
            </div>
            <SkeletonBlock className="mt-4 h-10 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
