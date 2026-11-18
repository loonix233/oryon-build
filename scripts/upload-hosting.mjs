/**
 * Subida por FTP/FTPS a un hosting normal (IONOS, Raiola, cdmon...).
 *
 * Variables:
 *
 *   ORYON_UPLOAD_URL         ftps://ftp.tudominio.es/descargas
 *   ORYON_UPLOAD_USER        usuario FTP
 *   ORYON_UPLOAD_PASSWORD    contraseña
 *   ORYON_UPLOAD_PUBLIC_URL  https://tudominio.es/descargas
 *   ORYON_UPLOAD_INSECURE=1  permite ftp:// sin TLS (no recomendado)
 *
 * La contraseña viaja en un archivo netrc temporal (0600) y no en la línea de
 * comandos, para que no quede en el historial ni en la lista de procesos.
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { URL } from "node:url";

export function uploadConfig() {
  const rawUrl = (process.env.ORYON_UPLOAD_URL ?? "").trim();
  const user = (process.env.ORYON_UPLOAD_USER ?? "").trim();
  const password = process.env.ORYON_UPLOAD_PASSWORD ?? "";
  const publicUrl = (process.env.ORYON_UPLOAD_PUBLIC_URL ?? "").trim();
  if (!rawUrl || !user || !password || !publicUrl) return null;

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (!["ftp:", "ftps:"].includes(parsed.protocol)) {
    throw new Error(
      `ORYON_UPLOAD_URL debe empezar por ftps:// (o ftp://): ${rawUrl}`,
    );
  }

  return {
    url: rawUrl.replace(/\/$/, ""),
    host: parsed.hostname,
    secure: parsed.protocol === "ftps:",
    insecure: process.env.ORYON_UPLOAD_INSECURE === "1",
    user,
    password,
    publicUrl: publicUrl.replace(/\/$/, ""),
  };
}

function netrcFile(config) {
  const file = path.join(
    os.tmpdir(),
    `oryon-upload-${crypto.randomBytes(8).toString("hex")}.netrc`,
  );
  const login = config.user.replace(/\s+/g, "");
  const password = config.password;
  fs.writeFileSync(
    file,
    `machine ${config.host}\n  login ${login}\n  password ${password}\n`,
    { mode: 0o600 },
  );
  return file;
}

/** Sube el archivo y comprueba que el servidor lo sirve por HTTP. */
export async function uploadToHosting(config, file) {
  const fileName = path.basename(file);
  const netrc = netrcFile(config);
  const target = `${config.url}/${fileName}`;

  try {
    const args = [
      "--silent",
      "--show-error",
      "--fail",
      "--ftp-create-dirs",
      "--connect-timeout",
      "20",
      "--netrc-file",
      netrc,
      "--upload-file",
      file,
    ];
    if (config.secure) args.push("--ssl-reqd");
    else if (!config.insecure) {
      throw new Error(
        "ORYON_UPLOAD_URL usa ftp:// sin cifrar. Usa ftps:// o define ORYON_UPLOAD_INSECURE=1.",
      );
    }
    args.push(target);

    const result = spawnSync("curl", args, { encoding: "utf8" });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      throw new Error(
        `curl terminó con ${result.status}: ${(result.stderr || "").trim().slice(0, 300)}`,
      );
    }

    const publicUrl = `${config.publicUrl}/${fileName}`;
    const check = await fetch(publicUrl, { method: "HEAD" }).catch(() => null);
    if (!check) {
      return {
        ok: false,
        publicUrl,
        message: "El archivo se subió, pero la URL pública no responde.",
      };
    }
    if (!check.ok) {
      return {
        ok: false,
        publicUrl,
        message: `La URL pública devuelve ${check.status}. Revisa la carpeta y el SSL del dominio.`,
      };
    }

    const size = Number(check.headers.get("content-length") ?? "0");
    const expected = fs.statSync(file).size;
    if (size > 0 && size !== expected) {
      return {
        ok: false,
        publicUrl,
        message: `El servidor sirve ${size} bytes y el archivo tiene ${expected}.`,
      };
    }

    return { ok: true, publicUrl, message: "" };
  } finally {
    fs.rmSync(netrc, { force: true });
  }
}
