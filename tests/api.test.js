import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { initDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';

function createTestApp() {
  const db = initDatabase(':memory:');
  const app = createApp(db, { rateLimit: false });
  return { db, app };
}

describe('MICHI Full-Stack API', () => {
  let app;

  beforeEach(() => {
    ({ app } = createTestApp());
  });

  it('reports health and seeded counts', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.counts.users).toBeGreaterThanOrEqual(5);
    expect(res.body.counts.journeys).toBeGreaterThanOrEqual(5);
    expect(res.body.counts.fieldNotes).toBeGreaterThanOrEqual(3);
  });

  it('supports registration, duplicate email rejection, login, logout, and password reset', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/auth/register').send({
      name: 'Hana Mori',
      email: 'hana@example.com',
      password: 'Password123!',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.handle).toBe('@hana.mori');

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Hana Two',
      email: 'hana@example.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('hana@example.com');

    await agent.post('/api/auth/logout');
    const afterLogout = await agent.get('/api/auth/me');
    expect(afterLogout.body.user).toBeNull();

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'hana@example.com' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.devResetUrl).toBeTruthy();

    const token = new URL(forgotRes.body.devResetUrl).searchParams.get('token');
    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewPassword456!' });
    expect(resetRes.status).toBe(200);

    const loginNew = await agent.post('/api/auth/login').send({
      email: 'hana@example.com',
      password: 'NewPassword456!',
    });
    expect(loginNew.status).toBe(200);
    expect(loginNew.body.user.email).toBe('hana@example.com');
  });

  it('enforces auth, ownership, visibility, and full journey CRUD', async () => {
    const anonCreate = await request(app).post('/api/journeys').send({});
    expect(anonCreate.status).toBe(401);

    const userA = request.agent(app);
    await userA.post('/api/auth/register').send({
      name: 'User Alpha',
      email: 'alpha@example.com',
      password: 'Password123!',
    });

    const userB = request.agent(app);
    await userB.post('/api/auth/register').send({
      name: 'User Beta',
      email: 'beta@example.com',
      password: 'Password123!',
    });

    // Private draft is visible to User A only
    const draftRes = await userA.post('/api/journeys').send({
      title: 'Secret Valley Draft',
      tag: 'Mountain',
      routeStart: 'Kiso',
      routeEnd: 'Nagano',
      days: 4,
      summary: 'A hidden draft trail.',
      status: 'draft',
      visibility: 'Private draft',
      stops: [
        { name: 'Kiso', day: 'DAY 01', mode: 'train', note: 'Start', lat: 35.84, lng: 137.69 },
        { name: 'Nagano', day: 'DAY 04', mode: 'walk', note: 'End', lat: 36.64, lng: 138.19 },
      ],
    });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.journey.id;

    const userBGetDraft = await userB.get(`/api/journeys/${draftId}`);
    expect(userBGetDraft.status).toBe(404);

    // Publish journey
    const pubRes = await userA.patch(`/api/journeys/${draftId}`).send({
      title: 'Kiso Valley Published',
      tag: 'Mountain',
      routeStart: 'Kiso',
      routeEnd: 'Nagano',
      days: 5,
      summary: 'Now published to the atlas.',
      status: 'published',
      visibility: 'Public',
      stops: [
        { name: 'Kiso', day: 'DAY 01', mode: 'train', note: 'Start', lat: 35.84, lng: 137.69 },
        { name: 'Nagano', day: 'DAY 05', mode: 'walk', note: 'End', lat: 36.64, lng: 138.19 },
      ],
    });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.journey.status).toBe('published');

    // User B cannot delete User A's journey
    const forbiddenDel = await userB.delete(`/api/journeys/${draftId}`);
    expect(forbiddenDel.status).toBe(403);

    // Search finds published journey
    const searchRes = await userB.get('/api/journeys?q=Kiso');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items.some((j) => j.id === draftId)).toBe(true);

    // User A deletes journey
    const delRes = await userA.delete(`/api/journeys/${draftId}`);
    expect(delRes.status).toBe(200);
    const afterDel = await userA.get(`/api/journeys/${draftId}`);
    expect(afterDel.status).toBe(404);
  });

  it('isolates likes, bookmarks, follows, and comments per user', async () => {
    const userB = request.agent(app);
    await userB.post('/api/auth/register').send({
      name: 'User Beta',
      email: 'beta2@example.com',
      password: 'Password123!',
    });

    const likeRes = await userB.post('/api/journeys/hidden-shikoku/like');
    expect(likeRes.status).toBe(200);
    expect(likeRes.body.liked).toBe(true);
    expect(likeRes.body.likesCount).toBe(1201);

    const bmRes = await userB.post('/api/journeys/hidden-shikoku/bookmark');
    expect(bmRes.status).toBe(200);
    expect(bmRes.body.bookmarked).toBe(true);

    const savedList = await userB.get('/api/journeys?savedOnly=true');
    expect(savedList.body.items.map((i) => i.id)).toContain('hidden-shikoku');

    // Anonymous viewer does not see User B's saved items
    const anonSaved = await request(app).get('/api/journeys?savedOnly=true');
    expect(anonSaved.body.items).toHaveLength(0);

    // Comment add & delete
    const commentRes = await userB
      .post('/api/journeys/hidden-shikoku/comments')
      .send({ text: 'Loved the river crossing!' });
    expect(commentRes.status).toBe(201);
    const commentId = commentRes.body.comment.id;

    const delComment = await userB.delete(`/api/journeys/comments/${commentId}`);
    expect(delComment.status).toBe(200);

    // Follow user
    const followRes = await userB.post('/api/users/@renfinds/follow');
    expect(followRes.status).toBe(200);
    expect(followRes.body.following).toBe(true);
    expect(followRes.body.followersCount).toBe(1);

    // Explore feed includes previewComments and followingOnly filter works
    const feedRes = await userB.get('/api/journeys?followingOnly=true');
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(
      feedRes.body.items.every((item) => item.author.handle === '@renfinds')
    ).toBe(true);

    const shikokuFeed = await request(app).get('/api/journeys?q=Shikoku');
    expect(shikokuFeed.body.items[0].previewComments.length).toBeGreaterThanOrEqual(1);
  });

  it('supports field notes CMS and geocoding', async () => {
    const userA = request.agent(app);
    await userA.post('/api/auth/register').send({
      name: 'Field Writer',
      email: 'writer@example.com',
      password: 'Password123!',
    });

    const createNote = await userA.post('/api/field-notes').send({
      title: 'Autumn rain on the Iida Line',
      excerpt: 'Watching mist lift off mountain rice terraces.',
      content: 'Twenty-five small stations along the Tenryu River valley.',
      journeyId: 'hidden-shikoku',
    });
    expect(createNote.status).toBe(201);
    expect(createNote.body.note.journeyId).toBe('hidden-shikoku');

    const getNote = await request(app).get(
      `/api/field-notes/${createNote.body.note.slug}`
    );
    expect(getNote.status).toBe(200);
    expect(getNote.body.note.title).toBe('Autumn rain on the Iida Line');

    const geoRes = await request(app).get('/api/geocode?q=Kyoto');
    expect(geoRes.status).toBe(200);
    expect(geoRes.body.results.length).toBeGreaterThan(0);
  });

  it('supports whole-trip blog, multi-photo stops, field-note sync, and batch uploads', async () => {
    const userA = request.agent(app);
    await userA.post('/api/auth/register').send({
      name: 'Photo Blogger',
      email: 'photoblog@example.com',
      password: 'Password123!',
    });

    // 1x1 transparent PNG
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );

    const batchRes = await userA
      .post('/api/uploads/batch')
      .attach('files', pngBytes, 'stop1.png')
      .attach('files', pngBytes, 'stop2.png');

    expect(batchRes.status).toBe(201);
    expect(batchRes.body.files).toHaveLength(2);
    const [pic1, pic2] = batchRes.body.files;

    const createRes = await userA.post('/api/journeys').send({
      title: 'Kumano Cedar Blog',
      tag: 'Slow travel',
      routeStart: 'Tanabe',
      routeEnd: 'Hongu',
      days: 4,
      summary: 'Four misty days through ancient cedar valleys.',
      storyContent:
        '## Setting out\n\nMorning mist hung over the mountain road.\n\n### Packing\n- Rain shell\n- Trail notebook',
      publishToFieldNotes: true,
      status: 'published',
      visibility: 'Public',
      stops: [
        {
          name: 'Tanabe',
          day: 'DAY 01',
          mode: 'local bus',
          note: 'Picked up trail maps at the station.',
          photos: [{ url: pic1.url, caption: 'Morning platform' }],
          lat: 33.7294,
          lng: 135.376,
        },
        {
          name: 'Hongu',
          day: 'DAY 04',
          mode: 'on foot',
          note: 'Arrived at the great torii before dusk.',
          photos: [
            { url: pic2.url, caption: 'River valley' },
            { url: pic1.url, caption: 'Cedar gate' },
          ],
          lat: 33.8403,
          lng: 135.7736,
        },
      ],
    });

    expect(createRes.status).toBe(201);
    const j = createRes.body.journey;
    expect(j.storyContent).toContain('## Setting out');
    expect(j.stops[0].photos).toHaveLength(1);
    expect(j.stops[0].photoUrl).toBe(pic1.url);
    expect(j.stops[1].photos).toHaveLength(2);
    expect(j.stops[1].photos[1].caption).toBe('Cedar gate');

    // Verify synced field note exists in /api/field-notes
    const notesRes = await request(app).get('/api/field-notes');
    expect(
      notesRes.body.items.some((n) => n.journeyId === j.id && n.title === 'Kumano Cedar Blog')
    ).toBe(true);
  });
});
