// Handles hosted sign-in, passkeys, sessions and workspace identity.
import { appleConfig, appleIdentity } from "./apple-auth.mjs";
import { randomUUID, createHash } from "node:crypto";
import * as oauth from "oauth4webapi";
import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";

const host = "apify-five.vercel.app";
const origin = "https://" + host;
const hash = (value) => createHash("sha256").update(value).digest("hex");
const cookie = (key, value, age) =>
  "__Host-" +
  key +
  "=" +
  value +
  "; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
  age;
const token = (req, key) =>
  req.headers.cookie?.match(
    new RegExp("(?:^|;\\s*)__Host-" + key + "=([a-f0-9-]{36})(?:;|$)"),
  )?.[1];
const read = async (storage, path) => {
  const file = await storage.get(path, {
    access: "private",
    useCache: false,
    headers: { "Accept-Encoding": "identity" },
  });
  return file ? new Response(file.stream).json() : null;
};
const save = (storage, path, value, options = {}) =>
  storage.put(path, JSON.stringify(value), {
    access: "private",
    addRandomSuffix: false,
    ...options,
  });
const sessionPath = (id) => "sessions/" + hash(id) + ".json";
export async function identity(req, storage) {
  const id = token(req, "account");
  if (!id) return null;
  const current = await read(storage, sessionPath(id));
  return current?.expires > Date.now() ? current : null;
}
const services = {
  apple: {
    issuer: "https://appleid.apple.com",
    authorization_endpoint: "https://appleid.apple.com/auth/authorize",
  },
  github: {
    issuer: "https://github.com",
    authorization_endpoint: "https://github.com/login/oauth/authorize",
    token_endpoint: "https://github.com/login/oauth/access_token",
    profile: "https://api.github.com/user",
    scope: "",
  },
  google: {
    issuer: "https://accounts.google.com",
    authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
    token_endpoint: "https://oauth2.googleapis.com/token",
    profile: "https://openidconnect.googleapis.com/v1/userinfo",
    scope: "openid profile",
  },
};
function provider(name) {
  if (name === "apple") {
    const config = appleConfig();
    return config
      ? {
          client: { client_id: config.clientId },
          config,
          server: services.apple,
          redirect: origin + "/editor/auth/apple/callback",
        }
      : null;
  }
  const client_id = process.env[name.toUpperCase() + "_CLIENT_ID"];
  const secret = process.env[name.toUpperCase() + "_CLIENT_SECRET"];
  return Object.hasOwn(services, name) && client_id && secret
    ? {
        client: { client_id },
        secret,
        server: services[name],
        redirect: origin + "/editor/auth/" + name + "/callback",
      }
    : null;
}
export async function accountRoute(req, res, storage, action) {
  const respond = (n, data) => res.status(n).json(data);
  const fail = () =>
    respond(400, { message: "Could not verify sign-in. Please retry." });
  const redirect = (url) => {
    res.setHeader("Location", url);
    return res.status(303).end();
  };
  if (req.headers.host !== host)
    return respond(403, { message: "Use the production site for sign-in." });
  const signed = await identity(req, storage);
  if (action === "status")
    return respond(200, {
      name: signed?.name,
      method: signed?.method,
      providers: Object.keys(services).filter(provider),
      hosted: true,
    });
  const [method, step] = action.split("/");
  const social = provider(method);
  const callback = social && step === "callback" && req.method === "GET";
  if (
    !callback &&
    (req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["x-editor"] !== "local")
  )
    return fail();
  if (action === "logout") {
    const id = token(req, "account");
    if (id)
      await save(
        storage,
        sessionPath(id),
        { expires: 0 },
        { allowOverwrite: true },
      );
    res.setHeader("Set-Cookie", cookie("account", "", 0));
    return respond(200, { ok: true });
  }
  if (signed) return fail();
  const register = method === "create";
  if (!social && !["create", "login"].includes(method)) return fail();
  const flowPath = (id) => "flows/" + hash(id) + ".json";
  if (step === "begin") {
    const id = randomUUID(),
      state = oauth.generateRandomState(),
      nonce = oauth.generateRandomNonce(),
      verifier = oauth.generateRandomCodeVerifier();
    let options;
    if (social) {
      const url = new URL(social.server.authorization_endpoint);
      url.search = new URLSearchParams({
        client_id: social.client.client_id,
        redirect_uri: social.redirect,
        response_type: "code",
        state,
        ...(method === "apple"
          ? { nonce, response_mode: "query" }
          : {
              scope: social.server.scope,
              code_challenge_method: "S256",
              code_challenge: await oauth.calculatePKCECodeChallenge(verifier),
            }),
      }).toString();
      options = { url: url.href };
    } else
      options = register
        ? await generateRegistrationOptions({
            rpName: "APIverse Schema Studio",
            rpID: host,
            userName: "APIverse " + id.slice(0, 8),
            authenticatorSelection: {
              residentKey: "required",
              userVerification: "required",
            },
          })
        : await generateAuthenticationOptions({
            rpID: host,
            userVerification: "required",
          });
    await save(
      storage,
      flowPath(id),
      {
        state,
        method,
        verifier,
        nonce,
        challenge: options.challenge,
        expires: Date.now() + 300000,
      },
      { ttlDays: 1 },
    );
    res.setHeader("Set-Cookie", cookie("signin", id, 300));
    return respond(200, options);
  }
  const id = token(req, "signin");
  if (!id || (!callback && step !== "finish"))
    return callback ? redirect("/?projects=1&signin=failed") : fail();
  const path = flowPath(id);
  try {
    const version = await storage.head(path);
    const flow = await read(storage, path);
    if (!flow || flow.method !== method || !(flow.expires > Date.now()))
      return fail();
    await save(
      storage,
      path,
      { expires: 0 },
      { allowOverwrite: true, ifMatch: version.etag, ttlDays: 1 },
    );
    let name, space;
    if (social) {
      if (!callback) return fail();
      const { client, server, secret, redirect } = social;
      const params = oauth.validateAuthResponse(
        server,
        client,
        new URLSearchParams({
          code: req.query.code || "",
          state: req.query.state || "",
        }),
        flow.state,
      );
      if (method === "apple") {
        const sub = await appleIdentity({
          code: params.get("code"),
          nonce: flow.nonce,
          redirect,
          config: social.config,
        });
        space = "account-" + hash("apple:" + sub);
        name = "Apple account";
      } else {
        const exchange = await oauth.authorizationCodeGrantRequest(
          server,
          client,
          oauth.ClientSecretPost(secret),
          params,
          redirect,
          flow.verifier,
        );
        const tokens = await oauth.processAuthorizationCodeResponse(
          server,
          client,
          exchange,
        );
        const profile = await fetch(server.profile, {
          headers: {
            Authorization: "Bearer " + tokens.access_token,
            "User-Agent": "APIverse-Schema-Studio",
          },
        });
        if (!profile.ok) return fail();
        const user = await profile.json();
        const sub = method === "google" ? user.sub : user.id;
        if (!sub) return fail();
        space = "account-" + hash(method + ":" + sub);
        name = String(user.login || user.name || method).slice(0, 70);
      }
    } else {
      const response = req.body;
      if (typeof response?.id !== "string") return fail();
      const credPath = "credentials/" + hash(response.id) + ".json";
      const check = {
        response,
        expectedOrigin: origin,
        expectedRPID: host,
        expectedChallenge: flow.challenge,
        requireUserVerification: true,
      };
      if (register) {
        const result = await verifyRegistrationResponse(check);
        if (!result.verified) return fail();
        const cred = result.registrationInfo.credential;
        if (cred.id !== response.id) return fail();
        space = "account-" + randomUUID();
        name = "APIverse " + id.slice(0, 8);
        await save(storage, credPath, {
          space,
          name,
          credential: {
            ...cred,
            publicKey: Buffer.from(cred.publicKey).toString("base64url"),
          },
        });
      } else {
        const stored = await read(storage, credPath);
        if (!stored) return fail();
        const credential = {
          ...stored.credential,
          publicKey: Buffer.from(stored.credential.publicKey, "base64url"),
        };
        const result = await verifyAuthenticationResponse({
          ...check,
          credential,
        });
        if (!result.verified) return fail();
        name = stored.name;
        space = stored.space;
        if (result.authenticationInfo.newCounter > credential.counter) {
          stored.credential.counter = result.authenticationInfo.newCounter;
          await save(storage, credPath, stored, { allowOverwrite: true });
        }
      }
    }
    const workspace = "workspaces/" + space + ".json";
    if (!(await read(storage, workspace))) await save(storage, workspace, []);
    const session = randomUUID();
    await save(
      storage,
      sessionPath(session),
      {
        space,
        name,
        method: social ? method : "passkey",
        expires: Date.now() + 7 * 86400000,
      },
      { ttlDays: 8 },
    );
    res.setHeader("Set-Cookie", [
      cookie("signin", "", 0),
      cookie("account", session, 604800),
    ]);
    return callback
      ? redirect("/?projects=1&authChanged=1")
      : respond(200, { ok: true });
  } catch {
    return callback ? redirect("/?projects=1&signin=failed") : fail();
  }
}
