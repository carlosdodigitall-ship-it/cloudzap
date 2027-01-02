import { PapiProvider, ZapiProvider, WhatsAppProvider, ZapiConfig } from "./provider";
import { EvolutionApiProvider, EvolutionConfig } from "./evolution-provider";
import { OpenWAProvider, OpenWAConfig, openWAConfigured } from "./openwa-provider";

export type WhatsAppProviderCredentials = ZapiConfig & EvolutionConfig & OpenWAConfig;
export function getWhatsAppProviderName(override?: string | null) {
  const explicit = (override || process.env.WHATSAPP_PROVIDER || "").trim().toLowerCase();
  if (["openwa", "evolution", "zapi", "papi"].includes(explicit)) return explicit;
  return openWAConfigured() ? "openwa" : "evolution";
}
export function getWhatsAppProvider(customCredentials?: WhatsAppProviderCredentials, providerOverride?: string | null): WhatsAppProvider {
  const provider = getWhatsAppProviderName(providerOverride);
  if (provider === "openwa") return new OpenWAProvider(customCredentials);
  if (provider === "papi") return new PapiProvider();
  if (provider === "zapi") return new ZapiProvider(customCredentials);
  return new EvolutionApiProvider(customCredentials);
}
export * from "./provider";
export * from "./evolution-provider";
export * from "./openwa-provider";
