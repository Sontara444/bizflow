import { cookies } from "next/headers";
import type { EmployeeRole } from "@/modules/employees/employee.types";

export const SESSION_COOKIE_NAME = "bizflow_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  employeeId: string;
  email: string;
  role: EmployeeRole;
  exp: number;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "Missing or too-short AUTH_SECRET environment variable. Set AUTH_SECRET in .env.local."
    );
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const paddingLength = (4 - (padded.length % 4)) % 4;
  const base64 = padded + "=".repeat(paddingLength);
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Signs a session payload using HMAC-SHA256 via Web Crypto so it works across
 * both Node.js Route Handlers and Next.js Proxy.
 */
export async function signSessionToken(
  data: Omit<SessionPayload, "exp">
): Promise<string> {
  const payload: SessionPayload = {
    ...data,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };

  const encoder = new TextEncoder();
  const payloadSegment = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(getAuthSecret());
  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payloadSegment)
  );
  const signatureSegment = toBase64Url(new Uint8Array(signatureBuffer));

  return `${payloadSegment}.${signatureSegment}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and checks its expiration.
 */
export async function verifySessionToken(
  token: string | undefined
): Promise<SessionPayload | null> {
  if (!token) {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [payloadSegment, signatureSegment] = parts;
  if (!payloadSegment || !signatureSegment) {
    return null;
  }

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey(getAuthSecret());
    const signatureBytes = fromBase64Url(signatureSegment);

    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      encoder.encode(payloadSegment)
    );

    if (!isValid) {
      return null;
    }

    const decodedJson = new TextDecoder().decode(fromBase64Url(payloadSegment));
    const parsed = JSON.parse(decodedJson) as SessionPayload;

    if (!parsed.employeeId || !parsed.exp || parsed.exp <= Date.now()) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function setSessionCookie(
  data: Omit<SessionPayload, "exp">
): Promise<void> {
  const token = await signSessionToken(data);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
