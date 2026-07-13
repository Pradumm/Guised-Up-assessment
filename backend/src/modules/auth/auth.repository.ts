import { eq, or } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { users, type NewUser, type User } from '../../db/schema.js';

/** Data access for users. The only layer that talks SQL. */
export const authRepository = {
  async findByEmail(email: string): Promise<User | undefined> {
    return db.query.users.findFirst({ where: eq(users.email, email) });
  },

  async findByEmailOrUsername(email: string, username: string): Promise<User | undefined> {
    return db.query.users.findFirst({
      where: or(eq(users.email, email), eq(users.username, username)),
    });
  },

  async create(data: NewUser): Promise<User> {
    const [row] = await db.insert(users).values(data).returning();
    return row!;
  },
};
