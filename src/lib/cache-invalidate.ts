import { revalidateTag } from "next/cache";

export function invalidateStorefrontCache(): void {
  try {
    revalidateTag("storefront-catalog");
  } catch {
    // Ignore outside Next.js request/cache context (e.g. CLI scripts/tests)
  }
}
