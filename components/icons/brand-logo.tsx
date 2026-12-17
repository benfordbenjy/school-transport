import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block shrink-0 bg-[url('/icons/school-bus-transport-svgrepo-com.svg')] bg-contain bg-center bg-no-repeat",
        className ?? "h-9 w-9",
      )}
    />
  );
}
