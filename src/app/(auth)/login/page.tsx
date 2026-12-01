import { AuthForm } from "@/components/AuthForm";
import { login } from "../actions";

export const metadata = { title: "Log in · Humanizer" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  return (
    <AuthForm
      mode="login"
      action={login}
      next={next}
      initialError={error ? "That link is invalid or has expired. Please log in." : undefined}
    />
  );
}
