import { authRepository } from './auth.repository.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { signToken } from '../../lib/jwt.js';
import { ConflictError, UnauthorizedError } from '../../lib/errors.js';
import type { User } from '../../db/schema.js';
import type { LoginInput, RegisterInput } from './auth.dto.js';

/** Public user view — never leak password_hash past this layer. */
export interface PublicUser {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
}

interface AuthResult {
  user: PublicUser;
  token: string;
}

const toPublic = (u: User): PublicUser => ({
  id: u.id,
  username: u.username,
  email: u.email,
  avatarUrl: u.avatarUrl,
});

export const authService = {
  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await authRepository.findByEmailOrUsername(input.email, input.username);
    if (existing) {
      const field = existing.email === input.email ? 'email' : 'username';
      throw new ConflictError(`An account with that ${field} already exists`, 'ALREADY_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await authRepository.create({
      username: input.username,
      email: input.email,
      passwordHash,
    });

    return { user: toPublic(user), token: signToken({ sub: user.id, username: user.username }) };
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await authRepository.findByEmail(input.email);
    // Same error whether email is unknown or password is wrong (no user enumeration).
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }
    return { user: toPublic(user), token: signToken({ sub: user.id, username: user.username }) };
  },
};
