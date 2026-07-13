import bcrypt from 'bcrypt';
import { env } from '../config/env.js';

/** Password hashing isolated behind two functions so the algorithm is swappable. */
export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, env.BCRYPT_COST);

export const verifyPassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);
