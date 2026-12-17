import { SkeletonBlock, SkeletonCardList } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-2xl space-y-4 px-4 py-6 md:max-w-3xl md:px-6 md:py-8"
      aria-busy="true"
      aria-label="Loading..."
    >
      <div className="flex items-center gap-3">
        <SkeletonBlock className="h-10 w-10" />
        <div className="space-y-2">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="h-3 w-24" />
        </div>
      </div>
      <div className="flex items-center justify-between rounded-lg border border-line bg-card px-4 py-3">
        <div className="space-y-2">
          <SkeletonBlock className="h-4 w-32" />
          <SkeletonBlock className="h-3 w-40" />
        </div>
        <SkeletonBlock className="h-8 w-16" />
      </div>
      <SkeletonCardList count={4} />
    </div>
  );
}
