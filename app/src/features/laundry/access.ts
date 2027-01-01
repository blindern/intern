import { hasGroupAccess, isInGroup } from "../../server/auth.js"
import type { UsersApiUser } from "../../server/users-api.js"

const ADMIN_GROUP = "vaskeriadmin"

export const isLaundryAdmin = (user: UsersApiUser) =>
  hasGroupAccess(user, ADMIN_GROUP)

export const hasLaundryAccess = (user: UsersApiUser) =>
  hasGroupAccess(user, "beboer") || isInGroup(user, ADMIN_GROUP)
