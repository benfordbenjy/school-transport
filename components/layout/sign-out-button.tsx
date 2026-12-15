"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();

  async function handleSignOut() {
    try {
      await createClient().auth.signOut();
    } catch (error) {
      console.error("Sign out failed", error);
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      aria-label="Sign out"
      className={cn(
        "flex items-center justify-center rounded-md text-muted hover:bg-background hover:text-foreground",
        className,
      )}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
