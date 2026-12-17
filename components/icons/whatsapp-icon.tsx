import { cn } from "@/lib/utils";

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block shrink-0 bg-[url('/icons/whatsapp.svg')] bg-contain bg-center bg-no-repeat",
        className ?? "h-4 w-4",
      )}
    />
  );
}
