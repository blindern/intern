import {
  createRemoteJWKSet,
  errors,
  jwtVerify,
  type JWTVerifyGetKey,
} from "jose"
import { hasGroupAccess } from "./auth.js"
import { getIdpPrefix } from "./saml2.js"
import { usersApi, type UsersApiUser } from "./users-api.js"

const CLIENT_ID = "blindern-app"

/** The message is shown to the user, and the app logs out on 401 and 403. */
export class AppApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

let keys: JWTVerifyGetKey | undefined
const getKeys = () =>
  (keys ??= createRemoteJWKSet(
    new URL(`${getIdpPrefix()}/simplesaml/module.php/oidc/jwks`),
  ))

const unauthorized = () =>
  new AppApiError(401, "unauthorized", "Du må logge inn.")

export async function readAccessToken(
  request: Request,
  key: JWTVerifyGetKey = getKeys(),
): Promise<string> {
  const token = /^Bearer (.+)$/.exec(
    request.headers.get("authorization") ?? "",
  )?.[1]
  if (!token) throw unauthorized()
  try {
    const { payload } = await jwtVerify(token, key, {
      issuer: getIdpPrefix(),
      audience: CLIENT_ID,
      algorithms: ["RS256"],
      // Only access tokens have scopes, not ID tokens.
      requiredClaims: ["sub", "exp", "scopes"],
    })
    return payload.sub!
  } catch (err) {
    if (isKeyProblem(err)) throw err
    throw unauthorized()
  }
}

/** Not being able to fetch the keys says nothing about the token, so it must not log anyone out. */
function isKeyProblem(err: unknown): boolean {
  return (
    !(err instanceof errors.JOSEError) ||
    err instanceof errors.JWKSTimeout ||
    err instanceof errors.JWKSInvalid ||
    err.code === errors.JOSEError.code
  )
}

/** The user comes from the full list, since getUser can't tell a failure from an unknown user. */
export async function getAppUser(
  request: Request,
  key?: JWTVerifyGetKey,
): Promise<{ user: UsersApiUser; users: UsersApiUser[] }> {
  const username = await readAccessToken(request, key)
  const users = await usersApi.getUsers()
  const user = users.find((u) => u.username === username)
  if (!user || !hasGroupAccess(user, "beboer")) {
    throw new AppApiError(403, "not_resident", "Dette er bare for beboere.")
  }
  return { user, users }
}
