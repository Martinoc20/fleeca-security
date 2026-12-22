import type { Metadata } from "next";
import { Panel } from "@/views/components/fleeca/ui";
import { RegisterForm } from "@/views/registro/register-form";

export const metadata: Metadata = { title: "Solicitar acceso" };

export default function RegisterPage() {
  return (
    <Panel className="w-full max-w-md p-7 md:p-8">
      <h1 className="text-xl font-bold tracking-tight">Solicitar acceso</h1>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Crea tu cuenta con tu nombre de Discord. La administración revisará la solicitud antes de darte acceso.
      </p>
      <RegisterForm />
    </Panel>
  );
}
