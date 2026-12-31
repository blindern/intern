import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
} from "jose"
import { afterEach, beforeAll, expect, test, vi } from "vitest"
import { getAppUser, readAccessToken } from "./app-auth.js"
import { usersApi } from "./users-api.js"

const issuer = "https://foreningenbs.no"
let pair: CryptoKeyPair
let keys: ReturnType<typeof createLocalJWKSet>

beforeAll(async () => {
  vi.stubEnv("DEV_SSO", "")
  pair = await generateKeyPair("RS256")
  keys = createLocalJWKSet({ keys: [await exportJWK(pair.publicKey)] })
})
afterEach(() => vi.restoreAllMocks())

async function request(claims: JWTPayload = {}, key = pair.privateKey) {
  const token = await new SignJWT({
    iss: issuer,
    aud: "blindern-app",
    sub: "kari",
    exp: Date.now() / 1000 + 60,
    scopes: ["openid"],
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256" })
    .sign(key)
  return new Request(issuer, { headers: { Authorization: `Bearer ${token}` } })
}

test("an access token names the user", async () => {
  expect(await readAccessToken(await request(), keys)).toBe("kari")
})

test.each([
  ["an expired token", { exp: 1 }],
  ["a token for another service", { aud: "other" }],
  ["another issuer", { iss: "https://example.com" }],
  ["an ID token", { scopes: undefined }],
])("%s is refused", async (_, claims) => {
  await expect(readAccessToken(await request(claims), keys)).rejects.toThrow(
    expect.objectContaining({ status: 401 }),
  )
})

test("a token signed by others is refused", async () => {
  const { privateKey } = await generateKeyPair("RS256")
  await expect(
    readAccessToken(await request({}, privateKey), keys),
  ).rejects.toThrow(expect.objectContaining({ status: 401 }))
})

test("no token is refused", async () => {
  await expect(readAccessToken(new Request(issuer), keys)).rejects.toThrow(
    expect.objectContaining({ status: 401 }),
  )
})

test("failing to fetch the keys does not log anyone out", async () => {
  const down = () => Promise.reject(new TypeError("fetch failed"))
  await expect(readAccessToken(await request(), down)).rejects.toThrow(
    "fetch failed",
  )
})

test.each([
  [["beboer"], true],
  [["admin"], true],
  [["utflyttet"], false],
  [[], false],
])("members of %j get in: %j", async (groups, allowed) => {
  const users = [{ username: "kari", groups }]
  vi.spyOn(usersApi, "getUsers").mockResolvedValue(users)
  const result = getAppUser(await request(), keys)
  if (allowed) expect((await result).user).toBe(users[0])
  else {
    await expect(result).rejects.toThrow(
      expect.objectContaining({ status: 403 }),
    )
  }
})

test("a deleted user is refused", async () => {
  vi.spyOn(usersApi, "getUsers").mockResolvedValue([])
  await expect(getAppUser(await request(), keys)).rejects.toThrow(
    expect.objectContaining({ status: 403 }),
  )
})
