import { SkeletonBlock } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading...">
      <div className="space-y-2">
        <SkeletonBlock className="h-7 w-48" />
        <SkeletonBlock className="h-4 w-72" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="rounded-lg border border-line bg-card"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="space-y-2">
                <SkeletonBlock className="h-4 w-28" />
                <SkeletonBlock className="h-3 w-40" />
              </div>
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
            <div className="grid gap-3 px-4 py-4 sm:grid-cols-2">
              {[0, 1, 2, 3, 4, 5].map((field) => (
                <div key={field} className="space-y-1.5">
                  <SkeletonBlock className="h-3 w-20" />
                  <SkeletonBlock className="h-10 w-full" />
                </div>
              ))}
            </div>
            <div className="flex justify-end px-4 pb-4">
              <SkeletonBlock className="h-9 w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-line bg-card p-4">
        <SkeletonBlock className="h-4 w-32" />
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((field) => (
            <SkeletonBlock key={field} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
