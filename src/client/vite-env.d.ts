/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The room server's address in production builds, e.g. https://agent-rooms.onrender.com (Agent Rooms ADR-0007). */
  readonly VITE_SERVER_URL?: string;
  /** Where to ask for a class to be deleted on this copy of the site: an https or mailto address (DEPLOY.md). */
  readonly VITE_CONTACT_URL?: string;
}
