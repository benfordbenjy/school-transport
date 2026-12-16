"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function SignOutButton({
  className,
  redirectTo = "/login",
}: {
  className?: string;
  redirectTo?: string;
}) {
  const router = useRouter();

  async function handleSignOut() {
    try {
      await createClient().auth.signOut();
    } catch (error) {
      console.error("Sign out failed", error);
    }
    router.replace(redirectTo);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      className={cn(
        "flex items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted hover:bg-background hover:text-foreground",
        className,
      )}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>Sign out</span>
    </button>
  );
}
