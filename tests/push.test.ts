import { generateKeyPairSync, createVerify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildFcmBody, createServiceJwt, isDeadTokenResponse, parseServiceAccount } from "@/lib/push";
import { parseDeviceToken, parsePlatform } from "@/lib/push-queries";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});
const sa = { project_id: "demo", client_email: "bot@demo.iam.gserviceaccount.com", private_key: privateKey };

describe("parseServiceAccount", () => {
  it("menerima JSON mentah dan base64", () => {
    const json = JSON.stringify(sa);
    expect(parseServiceAccount(json)?.project_id).toBe("demo");
    expect(parseServiceAccount(Buffer.from(json).toString("base64"))?.client_email).toBe(sa.client_email);
  });
  it("mengubah \n literal menjadi baris baru", () => {
    const r = parseServiceAccount(JSON.stringify({ ...sa, private_key: "a\nb" }));
    expect(r?.private_key).toBe("a\nb");
  });
  it("null untuk kosong, rusak, atau tidak lengkap", () => {
    expect(parseServiceAccount(undefined)).toBeNull();
    expect(parseServiceAccount("  ")).toBeNull();
    expect(parseServiceAccount("{bukan json")).toBeNull();
    expect(parseServiceAccount(JSON.stringify({ project_id: "x" }))).toBeNull();
  });
});

describe("createServiceJwt", () => {
  it("menghasilkan JWT RS256 yang tanda tangannya sah dan klaimnya benar", () => {
    const jwt = createServiceJwt(sa, 1_000);
    const [h, c, s] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    const claim = JSON.parse(Buffer.from(c, "base64url").toString());
    expect(claim).toMatchObject({ iss: sa.client_email, aud: "https://oauth2.googleapis.com/token", iat: 1000, exp: 4600 });
    expect(claim.scope).toContain("firebase.messaging");
    expect(createVerify("RSA-SHA256").update(`${h}.${c}`).verify(publicKey, Buffer.from(s, "base64url"))).toBe(true);
  });
});

describe("buildFcmBody", () => {
  it("memotong judul/isi dan menyertakan data", () => {
    const b = buildFcmBody("tok", { title: "t".repeat(300), body: "b".repeat(500), data: { type: "chat" } });
    expect(b.message.token).toBe("tok");
    expect(b.message.notification.title).toHaveLength(100);
    expect(b.message.notification.body).toHaveLength(200);
    expect(b.message.data).toEqual({ type: "chat" });
  });
});

describe("isDeadTokenResponse", () => {
  it("404 dan token tidak valid berarti mati; 500/403 tidak", () => {
    expect(isDeadTokenResponse(404, "")).toBe(true);
    expect(isDeadTokenResponse(400, '{"status":"INVALID_ARGUMENT","message":"The registration token is not a valid FCM registration token"}')).toBe(true);
    expect(isDeadTokenResponse(400, '{"status":"INVALID_ARGUMENT","message":"Invalid JSON payload"}')).toBe(false);
    expect(isDeadTokenResponse(500, "")).toBe(false);
    expect(isDeadTokenResponse(403, "")).toBe(false);
  });
});

describe("parseDeviceToken / parsePlatform", () => {
  it("memvalidasi token dan platform", () => {
    expect(parseDeviceToken("a".repeat(30))).toBe("a".repeat(30));
    expect(parseDeviceToken("pendek")).toBeNull();
    expect(parseDeviceToken("a b".repeat(10))).toBeNull();
    expect(parseDeviceToken("a".repeat(5000))).toBeNull();
    expect(parseDeviceToken(123)).toBeNull();
    expect(parsePlatform("android")).toBe("android");
    expect(parsePlatform("ios")).toBe("ios");
    expect(parsePlatform("web")).toBeNull();
  });
});
