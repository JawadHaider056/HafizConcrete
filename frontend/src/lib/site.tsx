import { createContext, useContext, type ReactNode } from "react";
import type { SiteInfo } from "./types";
import { useApi } from "./useApi";

const empty: SiteInfo = { factory_name: "HAFIZ CONCRETE", factory_phone: "", factory_address: "", whatsapp_number: "", contact_email: "", maps_embed_url: "" };
const Ctx = createContext<{ info: SiteInfo; loading: boolean }>({ info: empty, loading: true });
export const useSite = () => useContext(Ctx);
export function SiteProvider({ children }: { children: ReactNode }) {
  const { data, loading } = useApi<SiteInfo>("/api/public/site-info");
  return <Ctx.Provider value={{ info: data ?? empty, loading }}>{children}</Ctx.Provider>;
}
