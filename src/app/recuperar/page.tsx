import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { RecoverScreen } from "@/components/account/recover-screen";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default function Page() {
  return (
    <AccountPage title="Nueva contraseña">
      <RecoverScreen />
    </AccountPage>
  );
}
