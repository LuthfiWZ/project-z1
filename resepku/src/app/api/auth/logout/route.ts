import { clearAuthCookies } from "@/lib/auth/session";
import { apiSuccess } from "@/lib/errors/api-error";

export async function POST() {
  const response = apiSuccess({ loggedOut: true }, 200);
  clearAuthCookies(response);
  return response;
}
