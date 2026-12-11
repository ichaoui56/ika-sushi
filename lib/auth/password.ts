import "server-only";
import { verifyPasswordHash } from "../password-hashing";
export { hashPassword } from "../password-hashing";

export function verifyPassword(hash: string, password: string): Promise<boolean> {
  return verifyPasswordHash(hash, password);
}