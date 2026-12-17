import { cn } from "@/lib/utils";

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("skeleton rounded-md", className)}
    />
  );
}

export function SkeletonKpiCard() {
  return (
    <div className="rounded-lg border border-line bg-card p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-8 w-8" />
      </div>
      <SkeletonBlock className="mt-3 h-7 w-32" />
      <SkeletonBlock className="mt-2 h-3 w-20" />
    </div>
  );
}

export function SkeletonTableRow({ columns = 6 }: { columns?: number }) {
  return (
    <div className="flex items-center gap-4 border-b border-line px-4 py-3 last:border-b-0">
      {Array.from({ length: columns }).map((_, index) => (
        <SkeletonBlock
          key={index}
          className={cn(
            "h-4",
            index === 0 ? "flex-[2]" : index === columns - 1 ? "w-16" : "flex-1",
          )}
        />
      ))}
    </div>
  );
}

export function SkeletonCardList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-lg border border-line bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <SkeletonBlock className="h-9 w-9 rounded-full" />
              <div className="space-y-1.5">
                <SkeletonBlock className="h-4 w-32" />
                <SkeletonBlock className="h-3 w-40" />
              </div>
            </div>
            <SkeletonBlock className="h-5 w-16 rounded-full" />
          </div>
          <SkeletonBlock className="mt-3 h-9 w-full" />
          <div className="mt-3 flex gap-2">
            <SkeletonBlock className="h-10 flex-1" />
            <SkeletonBlock className="h-10 flex-1" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonProgressBar() {
  return (
    <div className="rounded-md border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <SkeletonBlock className="h-3 w-24" />
        <SkeletonBlock className="h-3 w-16" />
      </div>
      <SkeletonBlock className="mt-2 h-2 w-full rounded-full" />
    </div>
  );
}
