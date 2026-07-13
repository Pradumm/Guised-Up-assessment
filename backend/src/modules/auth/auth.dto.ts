import { z } from 'zod';

export const registerSchema = z.object({
  username: z
    .string()
    .min(3, 'username must be at least 3 chars')
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/, 'username may contain letters, numbers, underscore'),
  email: z.string().email(),
  password: z.string().min(8, 'password must be at least 8 chars').max(128),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
