import { describe, expect, it } from "vitest";
import { sha256Hex, signV4, signingKey } from "../scripts/s3-upload.mjs";

/**
 * Vector oficial de la documentación de AWS (Signature Version 4, ejemplo
 * "get-vanilla"): si este valor cambia, las subidas a R2/S3 fallarían con 403.
 */
describe("firma SigV4 para el alojamiento de instaladores", () => {
  it("reproduce el vector publicado por AWS", () => {
    const { signature } = signV4({
      method: "GET",
      canonicalUri: "/",
      headers: {
        host: "example.amazonaws.com",
        "x-amz-date": "20150830T123600Z",
      },
      payloadHash: sha256Hex(""),
      amzDate: "20150830T123600Z",
      region: "us-east-1",
      service: "service",
      accessKeyId: "AKIDEXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY",
    });

    expect(signature).toBe(
      "5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31",
    );
  });

  it("la clave de firma depende de fecha, región y servicio", () => {
    const base = signingKey("secreto", "20261118", "auto");
    expect(base.length).toBe(32);
    expect(signingKey("secreto", "20261119", "auto").equals(base)).toBe(false);
    expect(signingKey("secreto", "20261118", "us-east-1").equals(base)).toBe(false);
  });
});
