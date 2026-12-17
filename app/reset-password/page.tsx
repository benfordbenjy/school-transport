import { ResetPasswordView } from "@/components/auth/reset-password-view";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const { scope } = await searchParams;
  return <ResetPasswordView scope={scope === "admin" ? "admin" : "operator"} />;
}
