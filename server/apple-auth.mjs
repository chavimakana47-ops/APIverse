// Builds the Apple client secret and verifies the identity returned during sign-in.
import { SignJWT, createRemoteJWKSet, importPKCS8, jwtVerify } from "jose";

const issuer = "https://appleid.apple.com";
const appleKeys = createRemoteJWKSet(new URL("/auth/keys", issuer));
export function appleConfig(env = process.env) {
  const {
    APPLE_CLIENT_ID: clientId,
    APPLE_TEAM_ID: team,
    APPLE_KEY_ID: kid,
    APPLE_PRIVATE_KEY: pem,
  } = env;
  if (!clientId || !team || !kid || !pem?.includes("BEGIN PRIVATE KEY"))
    return null;
  return { clientId, team, kid, pem: pem.replace(/\\n/g, "\n") };
}

export async function appleIdentity(
  { code, nonce, redirect, config },
  keys = appleKeys,
  request = fetch,
) {
  if (!code || !nonce || !config)
    throw Error("Missing Apple sign-in parameters");
  const { clientId, team, kid, pem } = config;
  const secret = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid })
    .setIssuer(team)
    .setSubject(clientId)
    .setAudience(issuer)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(await importPKCS8(pem, "ES256"));
  const res = await request(issuer + "/auth/token", {
    method: "POST",
    redirect: "error",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: secret,
      code,
      redirect_uri: redirect,
    }),
  });
  if (!res.ok) throw Error("Apple rejected the authorization code");
  const { id_token } = await res.json();
  const { payload } = await jwtVerify(id_token, keys, {
    algorithms: ["RS256"],
    issuer,
    audience: clientId,
    requiredClaims: ["exp", "iat", "sub", "nonce"],
  });
  if (
    payload.nonce !== nonce ||
    typeof payload.sub !== "string" ||
    !payload.sub
  )
    throw Error("Invalid Apple identity");
  return payload.sub;
}
