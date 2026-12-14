import { TestMpesaButton } from "@/components/mpesa/test-mpesa-button";

export function DesktopHeader() {
  return (
    <header className="sticky top-0 z-30 hidden items-center justify-end border-b border-line bg-background px-8 py-3 md:flex">
      <TestMpesaButton />
    </header>
  );
}
