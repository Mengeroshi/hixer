import { cookies } from "next/headers";

export const SIGNUP_ROLE_COOKIE = "hixy-signup-role";
export const JUST_SIGNED_UP_COOKIE = "hixy-just-signed-up";
export const AUTH_NEXT_COOKIE = "hixy-auth-next";

const options = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 10,
  secure: process.env.NODE_ENV === "production",
};

export async function readSignupCookie(name: string) {
  const jar = await cookies();
  return jar.get(name)?.value;
}

export async function setSignupCookie(name: string, value: string) {
  const jar = await cookies();
  jar.set(name, value, options);
}

export async function deleteSignupCookie(name: string) {
  const jar = await cookies();
  jar.delete(name);
}
