import init from "./0001_init.ts"
import adminSessions from "./0002_admin_sessions.ts"

// Append new migrations here; ids must keep increasing.
export const migrations = {
  "0001_init": init,
  "0002_admin_sessions": adminSessions
}
