/**
 * Base URL of the seller/admin web app. Seller onboarding and the seller
 * workspace live there, so links from the storefront must follow the
 * environment (local dev admin runs on :3001) instead of a hard-coded host.
 */
export const ADMIN_APP_URL = (
  process.env.NEXT_PUBLIC_ADMIN_URL || "https://admin.novaorizon.com"
).replace(/\/+$/, "");
