import type { User } from "@zharfa/database";

export type PublicUser = {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  displayName: string;
  telegramHandle: string | null;
  githubHandle: string | null;
  linkedinHandle: string | null;
  stackOverflowHandle: string | null;
  role: User["role"];
  emailVerified: boolean;
  phoneVerified: boolean;
};

export function publicEmail(email: string): string {
  return email.endsWith("@mobile.invalid") ? "" : email;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: publicEmail(user.email),
    phone: user.phone,
    displayName: user.displayName,
    telegramHandle: user.telegramHandle,
    githubHandle: user.githubHandle,
    linkedinHandle: user.linkedinHandle,
    stackOverflowHandle: user.stackOverflowHandle,
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
    phoneVerified: Boolean(user.phoneVerifiedAt),
  };
}
