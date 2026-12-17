import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const initialError =
    error === "auth"
      ? "The sign-in link was invalid or expired. Please try again."
      : undefined;

  return <LoginForm variant="operator" initialError={initialError} />;
}
