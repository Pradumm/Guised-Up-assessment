import { sql } from 'drizzle-orm';
import { db, pool } from './client.js';
import { interactions, postEmbeddings, posts, users } from './schema.js';
import { hashPassword } from '../lib/password.js';
import { computeAuthenticity } from '../ranking/authenticity.js';
import { embeddingProvider } from '../embeddings/index.js';
import { logger } from '../lib/logger.js';

/**
 * Reproducible seed data (TSD requirement). Creates ≥2 test users, a spread of
 * posts across topics, embeddings, and interactions so the feed/relationship/
 * semantic signals are all exercised out of the box.
 *
 * Test logins:
 *   maya@example.com  / password123
 *   leo@example.com   / password123
 *   nina@example.com  / password123
 */
async function seed() {
  logger.info('seeding database…');

  // Clean slate (respects FK cascades).
  await db.execute(sql`TRUNCATE interactions, post_embeddings, posts, users RESTART IDENTITY CASCADE;`);

  const passwordHash = await hashPassword('password123');
  const [maya, leo, nina] = await db
    .insert(users)
    .values([
      { username: 'maya', email: 'maya@example.com', passwordHash, avatarUrl: null },
      { username: 'leo', email: 'leo@example.com', passwordHash, avatarUrl: null },
      { username: 'nina', email: 'nina@example.com', passwordHash, avatarUrl: null },
    ])
    .returning();

  const rawPosts: { author: string; text: string; imageUrl: string | null; hasFilter: boolean }[] = [
    { author: leo!.id, text: 'Got completely lost in Lisbon today and stumbled into the best little pastry shop. No plan, just wandering.', imageUrl: null, hasFilter: false },
    { author: leo!.id, text: 'Funny travel story: missed my train in Porto, ended up sharing wine with a stranger who became a friend.', imageUrl: null, hasFilter: false },
    { author: nina!.id, text: 'Tried making sourdough for the third time. Still looks like a rock but it tastes like progress.', imageUrl: null, hasFilter: false },
    { author: nina!.id, text: 'BUY NOW!!! 🔥🔥🔥 amazing deals #ad #sponsored #discount check link http://spam.example', imageUrl: 'https://img.example/promo.jpg', hasFilter: true },
    { author: maya!.id, text: 'Quiet morning journaling about how I actually want to show up for the people I love.', imageUrl: null, hasFilter: false },
    { author: leo!.id, text: 'Weekend hike turned into an unplanned camping trip. Cold, tired, completely happy.', imageUrl: null, hasFilter: false },
    { author: nina!.id, text: 'Hilarious moment: my dog stole an entire baguette on our trip and ran down the street with it.', imageUrl: null, hasFilter: false },
    { author: maya!.id, text: 'Learning to cook Thai food from a friend. Burned the first curry, second one was actually good.', imageUrl: null, hasFilter: false },
  ];

  const embeddings = await embeddingProvider.embedBatch(rawPosts.map((p) => p.text));

  const insertedPosts = [];
  for (let i = 0; i < rawPosts.length; i++) {
    const p = rawPosts[i]!;
    const authenticityScore = computeAuthenticity({ text: p.text, imageUrl: p.imageUrl, hasFilter: p.hasFilter });
    const [row] = await db
      .insert(posts)
      .values({ authorId: p.author, text: p.text, imageUrl: p.imageUrl, hasFilter: p.hasFilter, authenticityScore })
      .returning();
    await db.insert(postEmbeddings).values({ postId: row!.id, embedding: embeddings[i]!, model: embeddingProvider.model });
    insertedPosts.push(row!);
  }

  // Maya genuinely engages with Leo's content → strong relationship signal.
  const leoPosts = insertedPosts.filter((p) => p.authorId === leo!.id);
  await db.insert(interactions).values([
    { userId: maya!.id, postId: leoPosts[0]!.id, type: 'reaction' },
    { userId: maya!.id, postId: leoPosts[0]!.id, type: 'reply' },
    { userId: maya!.id, postId: leoPosts[1]!.id, type: 'reaction' },
    { userId: maya!.id, postId: leoPosts[1]!.id, type: 'view' },
    { userId: maya!.id, postId: insertedPosts.find((p) => p.authorId === nina!.id)!.id, type: 'view' },
  ]);

  logger.info(
    { users: 3, posts: insertedPosts.length },
    'seed complete — login maya@example.com / password123',
  );
  await pool.end();
}

seed().catch((err) => {
  logger.error({ err }, 'seed failed');
  process.exit(1);
});
