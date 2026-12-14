import { redirect } from "next/navigation";

// Nastavitev je zdaj del registracije.
export default function SetupPage() {
  redirect("/dashboard");
}
