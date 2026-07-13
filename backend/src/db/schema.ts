import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
  varchar,
  vector,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { env } from '../config/env.js';

/**
 * NOTE: The authoritative schema — including the pgvector extension, the HNSW
 * ANN index, DESC-ordered indexes, and the partial unique view-dedupe index —
 * lives in src/db/migrations/0000_init.sql (run via `npm run db:migrate`).
 *
 * This file defines the same tables for Drizzle's query builder + inferred
 * types. Basic secondary indexes are declared here for documentation; the
 * migration is what actually shapes the database.
 */

/** Interaction taxonomy — feeds relationship depth (TSD §9.2). */
export const interactionType = pgEnum('interaction_type', ['view', 'reply', 'reaction']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  username: varchar('username', { length: 50 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable(
  'posts',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    imageUrl: text('image_url'),
    hasFilter: boolean('has_filter').notNull().default(false),
    authenticityScore: real('authenticity_score').notNull().default(0),
    viewCount: integer('view_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    createdAtIdx: index('idx_posts_created_at').on(t.createdAt),
    authorIdx: index('idx_posts_author').on(t.authorId),
    authenticityIdx: index('idx_posts_authenticity').on(t.authenticityScore),
  }),
);

export const interactions = pgTable(
  'interactions',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    postId: uuid('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    type: interactionType('type').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userCreatedIdx: index('idx_interactions_user_created').on(t.userId, t.createdAt),
    postIdx: index('idx_interactions_post').on(t.postId),
  }),
);

export const postEmbeddings = pgTable('post_embeddings', {
  postId: uuid('post_id')
    .primaryKey()
    .references(() => posts.id, { onDelete: 'cascade' }),
  embedding: vector('embedding', { dimensions: env.EMBEDDING_DIMENSIONS }).notNull(),
  model: varchar('model', { length: 100 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Inferred row types — reused across repositories/services and shared with tests.
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;
export type Interaction = typeof interactions.$inferSelect;
export type NewInteraction = typeof interactions.$inferInsert;
export type PostEmbedding = typeof postEmbeddings.$inferSelect;
