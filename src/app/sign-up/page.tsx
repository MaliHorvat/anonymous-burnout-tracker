import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Registracija | Burnout Tracker" };

export default function SignUpPage() {
  return <AuthForm mode="sign-up" />;
}
