import { SkeletonBlock, SkeletonProgressBar } from "@/components/ui/skeleton";

function SectionSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="rounded-lg border border-line bg-card">
      <div className="border-b border-line px-4 py-4 md:px-5">
        <SkeletonBlock className="h-4 w-36" />
        <SkeletonBlock className="mt-2 h-3 w-48" />
      </div>
      <div className="space-y-3 px-4 py-4 md:px-5">
        {Array.from({ length: rows }).map((_, index) => (
          <SkeletonBlock key={index} className="h-11 w-full" />
        ))}
      </div>
    </div>
  );
}

export default function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading...">
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-32" />
        <SkeletonBlock className="h-4 w-64" />
      </div>
      <SkeletonBlock className="h-16 w-full rounded-lg md:hidden" />
      <SectionSkeleton rows={4} />
      <SectionSkeleton rows={2} />
      <div className="grid gap-5 lg:grid-cols-2">
        <SectionSkeleton rows={3} />
        <SectionSkeleton rows={3} />
      </div>
      <div className="rounded-lg border border-line bg-card p-4">
        <SkeletonProgressBar />
      </div>
    </div>
  );
}
