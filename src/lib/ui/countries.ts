/**
 * Lista de países para el selector de teléfono.
 *
 * Nombre en español, prefijo internacional sin `+` y bandera derivada del
 * código ISO. Se busca por nombre o por prefijo.
 */
export interface Country {
  /** ISO 3166-1 alfa-2. */
  code: string;
  name: string;
  dial: string;
}

export const COUNTRIES: Country[] = [
  { code: "ES", name: "España", dial: "34" },
  { code: "PT", name: "Portugal", dial: "351" },
  { code: "AD", name: "Andorra", dial: "376" },
  { code: "GI", name: "Gibraltar", dial: "350" },
  { code: "FR", name: "Francia", dial: "33" },
  { code: "DE", name: "Alemania", dial: "49" },
  { code: "IT", name: "Italia", dial: "39" },
  { code: "GB", name: "Reino Unido", dial: "44" },
  { code: "IE", name: "Irlanda", dial: "353" },
  { code: "NL", name: "Países Bajos", dial: "31" },
  { code: "BE", name: "Bélgica", dial: "32" },
  { code: "LU", name: "Luxemburgo", dial: "352" },
  { code: "CH", name: "Suiza", dial: "41" },
  { code: "AT", name: "Austria", dial: "43" },
  { code: "DK", name: "Dinamarca", dial: "45" },
  { code: "SE", name: "Suecia", dial: "46" },
  { code: "NO", name: "Noruega", dial: "47" },
  { code: "FI", name: "Finlandia", dial: "358" },
  { code: "IS", name: "Islandia", dial: "354" },
  { code: "PL", name: "Polonia", dial: "48" },
  { code: "CZ", name: "República Checa", dial: "420" },
  { code: "SK", name: "Eslovaquia", dial: "421" },
  { code: "HU", name: "Hungría", dial: "36" },
  { code: "RO", name: "Rumanía", dial: "40" },
  { code: "BG", name: "Bulgaria", dial: "359" },
  { code: "GR", name: "Grecia", dial: "30" },
  { code: "HR", name: "Croacia", dial: "385" },
  { code: "SI", name: "Eslovenia", dial: "386" },
  { code: "RS", name: "Serbia", dial: "381" },
  { code: "BA", name: "Bosnia y Herzegovina", dial: "387" },
  { code: "ME", name: "Montenegro", dial: "382" },
  { code: "AL", name: "Albania", dial: "355" },
  { code: "MK", name: "Macedonia del Norte", dial: "389" },
  { code: "MT", name: "Malta", dial: "356" },
  { code: "CY", name: "Chipre", dial: "357" },
  { code: "EE", name: "Estonia", dial: "372" },
  { code: "LV", name: "Letonia", dial: "371" },
  { code: "LT", name: "Lituania", dial: "370" },
  { code: "UA", name: "Ucrania", dial: "380" },
  { code: "MD", name: "Moldavia", dial: "373" },
  { code: "RU", name: "Rusia", dial: "7" },
  { code: "TR", name: "Turquía", dial: "90" },
  { code: "MA", name: "Marruecos", dial: "212" },
  { code: "DZ", name: "Argelia", dial: "213" },
  { code: "TN", name: "Túnez", dial: "216" },
  { code: "EG", name: "Egipto", dial: "20" },
  { code: "NG", name: "Nigeria", dial: "234" },
  { code: "ZA", name: "Sudáfrica", dial: "27" },
  { code: "KE", name: "Kenia", dial: "254" },
  { code: "SN", name: "Senegal", dial: "221" },
  { code: "CI", name: "Costa de Marfil", dial: "225" },
  { code: "CM", name: "Camerún", dial: "237" },
  { code: "GH", name: "Ghana", dial: "233" },
  { code: "IL", name: "Israel", dial: "972" },
  { code: "SA", name: "Arabia Saudí", dial: "966" },
  { code: "AE", name: "Emiratos Árabes Unidos", dial: "971" },
  { code: "QA", name: "Catar", dial: "974" },
  { code: "KW", name: "Kuwait", dial: "965" },
  { code: "BH", name: "Baréin", dial: "973" },
  { code: "OM", name: "Omán", dial: "968" },
  { code: "JO", name: "Jordania", dial: "962" },
  { code: "LB", name: "Líbano", dial: "961" },
  { code: "IQ", name: "Irak", dial: "964" },
  { code: "IN", name: "India", dial: "91" },
  { code: "PK", name: "Pakistán", dial: "92" },
  { code: "BD", name: "Bangladés", dial: "880" },
  { code: "LK", name: "Sri Lanka", dial: "94" },
  { code: "CN", name: "China", dial: "86" },
  { code: "HK", name: "Hong Kong", dial: "852" },
  { code: "TW", name: "Taiwán", dial: "886" },
  { code: "JP", name: "Japón", dial: "81" },
  { code: "KR", name: "Corea del Sur", dial: "82" },
  { code: "SG", name: "Singapur", dial: "65" },
  { code: "MY", name: "Malasia", dial: "60" },
  { code: "TH", name: "Tailandia", dial: "66" },
  { code: "VN", name: "Vietnam", dial: "84" },
  { code: "ID", name: "Indonesia", dial: "62" },
  { code: "PH", name: "Filipinas", dial: "63" },
  { code: "AU", name: "Australia", dial: "61" },
  { code: "NZ", name: "Nueva Zelanda", dial: "64" },
  { code: "US", name: "Estados Unidos", dial: "1" },
  { code: "CA", name: "Canadá", dial: "1" },
  { code: "MX", name: "México", dial: "52" },
  { code: "GT", name: "Guatemala", dial: "502" },
  { code: "HN", name: "Honduras", dial: "504" },
  { code: "SV", name: "El Salvador", dial: "503" },
  { code: "NI", name: "Nicaragua", dial: "505" },
  { code: "CR", name: "Costa Rica", dial: "506" },
  { code: "PA", name: "Panamá", dial: "507" },
  { code: "CU", name: "Cuba", dial: "53" },
  { code: "DO", name: "República Dominicana", dial: "1" },
  { code: "PR", name: "Puerto Rico", dial: "1" },
  { code: "CO", name: "Colombia", dial: "57" },
  { code: "VE", name: "Venezuela", dial: "58" },
  { code: "EC", name: "Ecuador", dial: "593" },
  { code: "PE", name: "Perú", dial: "51" },
  { code: "BO", name: "Bolivia", dial: "591" },
  { code: "CL", name: "Chile", dial: "56" },
  { code: "AR", name: "Argentina", dial: "54" },
  { code: "UY", name: "Uruguay", dial: "598" },
  { code: "PY", name: "Paraguay", dial: "595" },
  { code: "BR", name: "Brasil", dial: "55" },
  { code: "GY", name: "Guyana", dial: "592" },
  { code: "SR", name: "Surinam", dial: "597" },
];

/** Bandera a partir del código ISO: dos «regional indicators». */
export function flagOf(code: string): string {
  const upper = code.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "🌐";
  return String.fromCodePoint(
    ...[...upper].map((char) => 0x1f1e6 + char.charCodeAt(0) - 65),
  );
}

/** Sin acentos ni mayúsculas, para buscar «espana» y encontrar «España». */
export function normalizeCountrySearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}
