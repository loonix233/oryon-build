/**
 * Subida a un almacén compatible con S3 (Cloudflare R2, Backblaze B2, MinIO...).
 *
 * Se usa desde `desktop-release.mjs` cuando existen las variables:
 *
 *   ORYON_S3_ENDPOINT          https://<cuenta>.r2.cloudflarestorage.com
 *   ORYON_S3_BUCKET            oryon
 *   ORYON_S3_REGION            auto (R2) | us-east-1 | ...
 *   ORYON_S3_ACCESS_KEY_ID     ...
 *   ORYON_S3_SECRET_ACCESS_KEY ...
 *   ORYON_S3_PUBLIC_URL        https://descargas.oryon.es
 *
 * No añade dependencias: firma SigV4 y sube el archivo en streaming.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import { URL } from "node:url";

const encodeRfc3986 = (value) =>
  encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

export const sha256Hex = (data) =>
  crypto.createHash("sha256").update(data).digest("hex");

const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();

export function signingKey(secret, dateStamp, region, service = "s3") {
  const kDate = hmac(`AWS4${secret}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, "aws4_request");
}

/** Firma SigV4 de una petición ya normalizada. Exportada para poder probarla. */
export function signV4(input) {
  const {
    method,
    canonicalUri,
    canonicalQuery = "",
    headers,
    payloadHash,
    amzDate,
    region,
    service = "s3",
    accessKeyId,
    secretAccessKey,
  } = input;

  const names = Object.keys(headers)
    .map((name) => name.toLowerCase())
    .sort();
  const canonicalHeaders = names
    .map((name) => `${name}:${String(headers[name]).trim()}\n`)
    .join("");
  const signedHeaders = names.join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signature = crypto
    .createHmac("sha256", signingKey(secretAccessKey, dateStamp, region, service))
    .update(stringToSign)
    .digest("hex");

  return {
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    signature,
  };
}

function hashFile(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    fs.createReadStream(file)
      .on("data", (chunk) => hash.update(chunk))
      .on("error", reject)
      .on("end", () => resolve(hash.digest("hex")));
  });
}

function request(options, bodyStream) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let text = "";
      res.on("data", (chunk) => (text += chunk));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: text }));
    });
    req.on("error", reject);
    if (bodyStream) bodyStream.pipe(req);
    else req.end();
  });
}

export async function s3PutFile(config, key, file) {
  const endpoint = new URL(config.endpoint);
  const payloadHash = await hashFile(file);
  const now = new Date();
  const amzDate = `${now.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
  const canonicalUri = `/${encodeRfc3986(config.bucket).replace(/%2F/g, "/")}/${key
    .split("/")
    .map(encodeRfc3986)
    .join("/")}`;

  const headers = {
    "content-type": "application/octet-stream",
    host: endpoint.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };

  const { authorization } = signV4({
    method: "PUT",
    canonicalUri,
    headers,
    payloadHash,
    amzDate,
    region: config.region,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
  });

  const result = await request(
    {
      protocol: "https:",
      hostname: endpoint.hostname,
      port: endpoint.port || 443,
      method: "PUT",
      path: canonicalUri,
      headers: {
        ...headers,
        authorization,
        "content-length": fs.statSync(file).size,
      },
    },
    fs.createReadStream(file),
  );

  return {
    ok: result.status >= 200 && result.status < 300,
    status: result.status,
    body: result.body.slice(0, 500),
    publicUrl: `${config.publicUrl.replace(/\/$/, "")}/${key}`,
  };
}

/** Comprueba la firma con el vector publicado en la documentación de AWS. */
if (process.argv.includes("--self-test")) {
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
  const expected = "5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31";
  console.log(signature);
  console.log(signature === expected ? "firma OK" : "firma MAL");
  process.exit(signature === expected ? 0 : 1);
}
