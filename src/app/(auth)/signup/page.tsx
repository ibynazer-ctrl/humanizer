import { AuthForm } from "@/components/AuthForm";
import { signup } from "../actions";

export const metadata = { title: "Sign up · Humanizer" };

export default function SignupPage() {
  return <AuthForm mode="signup" action={signup} />;
}
