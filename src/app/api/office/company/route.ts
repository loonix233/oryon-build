import { toPublicCompany } from "@/lib/office/company";
import { isLlmConfigured, llmBaseUrlHost } from "@/lib/office/llm";

/**
 * Organigrama público de la oficina: departamentos, empleados y modelos.
 * No incluye prompts ni claves. La UI lo usa para pintar la empresa y los NPCs.
 */
export async function GET(request: Request) {
  // Leer una cabecera marca la ruta como dinámica: evita que el estado del
  // proveedor de IA quede congelado en el build.
  void request.headers.get("user-agent");
  const company = toPublicCompany(isLlmConfigured());
  return Response.json({
    ...company,
    provider: {
      configured: isLlmConfigured(),
      host: isLlmConfigured() ? llmBaseUrlHost() : null,
    },
  });
}
