import { ForgotPasswordView } from "@/components/auth/forgot-password-view";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const { scope } = await searchParams;
  return (
    <ForgotPasswordView scope={scope === "admin" ? "admin" : "operator"} />
  );
}
