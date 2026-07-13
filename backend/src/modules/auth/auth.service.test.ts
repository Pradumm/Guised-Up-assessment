import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authService } from './auth.service.js';
import { authRepository } from './auth.repository.js';
import { hashPassword } from '../../lib/password.js';
import { AppError } from '../../lib/errors.js';

vi.mock('./auth.repository.js', () => ({
  authRepository: {
    findByEmail: vi.fn(),
    findByEmailOrUsername: vi.fn(),
    create: vi.fn(),
  },
}));

const repo = vi.mocked(authRepository);

beforeEach(() => vi.clearAllMocks());

describe('authService', () => {
  describe('register', () => {
    it('creates a user and returns a token, never leaking the password hash', async () => {
      repo.findByEmailOrUsername.mockResolvedValue(undefined);
      repo.create.mockResolvedValue({
        id: 'u1',
        username: 'maya',
        email: 'maya@example.com',
        passwordHash: 'secret-hash',
        avatarUrl: null,
        createdAt: new Date(),
      });

      const res = await authService.register({
        username: 'maya',
        email: 'maya@example.com',
        password: 'password123',
      });

      expect(res.token).toEqual(expect.any(String));
      expect(res.user).toEqual({ id: 'u1', username: 'maya', email: 'maya@example.com', avatarUrl: null });
      expect(JSON.stringify(res.user)).not.toContain('secret-hash');
    });

    it('rejects a duplicate email/username with 409', async () => {
      repo.findByEmailOrUsername.mockResolvedValue({
        id: 'u1', username: 'maya', email: 'maya@example.com',
        passwordHash: 'x', avatarUrl: null, createdAt: new Date(),
      });

      await expect(
        authService.register({ username: 'maya', email: 'maya@example.com', password: 'password123' }),
      ).rejects.toMatchObject({ statusCode: 409 } satisfies Partial<AppError>);
    });
  });

  describe('login', () => {
    it('returns a token for valid credentials', async () => {
      const passwordHash = await hashPassword('password123');
      repo.findByEmail.mockResolvedValue({
        id: 'u1', username: 'maya', email: 'maya@example.com',
        passwordHash, avatarUrl: null, createdAt: new Date(),
      });

      const res = await authService.login({ email: 'maya@example.com', password: 'password123' });
      expect(res.token).toEqual(expect.any(String));
    });

    it('rejects wrong password with 401 INVALID_CREDENTIALS', async () => {
      const passwordHash = await hashPassword('password123');
      repo.findByEmail.mockResolvedValue({
        id: 'u1', username: 'maya', email: 'maya@example.com',
        passwordHash, avatarUrl: null, createdAt: new Date(),
      });

      await expect(
        authService.login({ email: 'maya@example.com', password: 'wrong' }),
      ).rejects.toMatchObject({ statusCode: 401, code: 'INVALID_CREDENTIALS' });
    });

    it('rejects unknown email with the same 401 (no user enumeration)', async () => {
      repo.findByEmail.mockResolvedValue(undefined);
      await expect(
        authService.login({ email: 'nobody@example.com', password: 'password123' }),
      ).rejects.toMatchObject({ statusCode: 401, code: 'INVALID_CREDENTIALS' });
    });
  });
});
