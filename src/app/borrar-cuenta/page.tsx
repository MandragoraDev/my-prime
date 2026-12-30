import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DeleteAccountScreen } from "@/components/account/delete-account-screen";

export const metadata: Metadata = { title: "Borrar mi cuenta" };

export default function Page() {
  return (
    <AccountPage title="Borrar mi cuenta">
      <DeleteAccountScreen />
    </AccountPage>
  );
}
