import { headers } from "next/headers";
import { SettingsView } from "@/components/settings/settings-view";

export default async function SettingsPage() {
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol =
    host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https";

  return (
    <SettingsView
      appOrigin={`${protocol}://${host}`}
      hasCallbackSecret={Boolean(process.env.MPESA_CALLBACK_SECRET)}
    />
  );
}
