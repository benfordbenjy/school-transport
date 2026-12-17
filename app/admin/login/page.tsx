import { LoginForm } from "@/components/auth/login-form";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const initialError =
    error === "access_denied"
      ? "Access denied. This account does not have Super Admin privileges."
      : error === "auth"
        ? "The sign-in link was invalid or expired. Please try again."
        : undefined;

  return <LoginForm variant="admin" initialError={initialError} />;
}
