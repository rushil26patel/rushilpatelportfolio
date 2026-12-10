import { eq } from 'drizzle-orm';
import { getStore } from '@netlify/blobs';
import { getUser } from '@netlify/identity';
import { fileTypeFromBuffer } from 'file-type';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { portfolio } from '../../db/schema.js';

const mediaPath = /^\/api\/media\/([a-f0-9-]{36}\.(?:jpg|png|webp|pdf))$/;
const assetPath = /^\/assets\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp|pdf)$/;
const text = z.string().trim().max(4000);
const required = text.min(1);
const link = z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(1000)]);
const file = z.string().refine(value => !value || mediaPath.test(value) || assetPath.test(value));
const color = z.string().regex(/^#[a-f\d]{6}$/i);
const date = z.string().regex(/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/);
const lines = z.array(required).max(40);
const photos = z.array(z.object({ src: file.refine(value => !!value && !value.endsWith('.pdf')), caption: required })).max(24);
const schema = z.object({
  profile: z.object({ name: required, initials: z.string().trim().min(1).max(4), title: required, tagline: required,
    location: required, studying: required, linkedin: link, email: z.email().max(254),
    photo: file.refine(value => !value.endsWith('.pdf')), cover: file.refine(value => !value.endsWith('.pdf')),
    resume: file.refine(value => !value || value.endsWith('.pdf')) }),
  theme: z.object({ light: color, dark: color, lightText: color, darkText: color, cover: color }),
  about: lines,
  experience: z.array(z.object({ organization: required, linkedin: link, logo: file.refine(value => !value.endsWith('.pdf')),
    roles: z.array(z.object({ title: required, start: date, end: z.union([z.literal(''), date]), location: text, arrangement: text,
      description: text, responsibilities: lines, photos }).refine(value => !value.end || value.end >= value.start, 'End month must not precede start month')).max(24) })).max(12),
  projects: z.array(z.object({ title: required, kicker: text, location: text, date: text, description: text, responsibilities: lines, skills: lines, photos })).max(30),
  education: z.array(z.object({ school: required, subject: required, status: text })).max(24),
  skills: z.array(z.object({ category: required, items: lines })).max(20),
  certifications: z.array(z.object({ name: required, issuer: required, date: text, credential: text, link, file })).max(30),
});

const mediaTypes: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: privateHeaders });
const deny = (status: number, error: string) => json({ error }, status);
const owner = async () => (await getUser())?.roles?.includes('portfolio-owner') === true;
const getMediaStore = () => getStore({ name: 'portfolio-media', consistency: 'strong' });

async function published() {
  const [row] = await db.select().from(portfolio).where(eq(portfolio.id, 1)).limit(1);
  return row?.document as z.infer<typeof schema> | undefined;
}

function mediaReferences(document: z.infer<typeof schema> | undefined) {
  if (!document) return [];
  return [document.profile.photo, document.profile.cover, document.profile.resume,
    ...document.experience.flatMap(group => [group.logo, ...group.roles.flatMap(role => role.photos.map(photo => photo.src))]),
    ...document.projects.flatMap(project => project.photos.map(photo => photo.src)),
    ...document.certifications.map(certificate => certificate.file)];
}

export default async function handler(request: Request) {
  const url = new URL(request.url);
  const { pathname } = url;
  try {
    if (pathname === '/api/portfolio' && request.method === 'GET') {
      const document = await published();
      return document ? json(document) : new Response(null, { status: 204, headers: privateHeaders });
    }

    const media = pathname.match(mediaPath);
    if (media && request.method === 'GET') {
      const isPublished = mediaReferences(await published()).includes(pathname);
      if (!isPublished && !(await owner())) return deny(404, 'File not found.');
      const bytes = await getMediaStore().get(media[1], { type: 'arrayBuffer' });
      if (!bytes) return deny(404, 'File not found.');
      const extension = media[1].split('.').at(-1)!;
      return new Response(bytes, { headers: {
        ...privateHeaders,
        'Content-Type': mediaTypes[extension],
        'Content-Security-Policy': "default-src 'none'; sandbox",
        ...(extension === 'pdf' ? { 'Content-Disposition': 'attachment; filename="portfolio-document.pdf"' } : {}),
      } });
    }

    if (!await owner()) return deny(403, 'Only the portfolio owner can access this action.');
    if (pathname === '/api/owner' && request.method === 'GET') return json({ document: await published() ?? null });
    if (request.headers.get('origin') !== url.origin) return deny(403, 'The request must come from this website.');

    if (pathname === '/api/portfolio' && request.method === 'PUT') {
      if (!request.headers.get('content-type')?.startsWith('application/json')) return deny(415, 'JSON is required.');
      const body = await request.text();
      if (body.length > 250000) return deny(413, 'The portfolio document is too large.');
      let value: unknown;
      try { value = JSON.parse(body); } catch { return deny(400, 'The portfolio document is not valid JSON.'); }
      const result = schema.safeParse(value);
      if (!result.success) return deny(400, result.error.issues.slice(0, 4).map(issue => `${issue.path.join('.')}: ${issue.message}`).join(' · '));
      await db.insert(portfolio).values({ id: 1, document: result.data }).onConflictDoUpdate({
        target: portfolio.id, set: { document: result.data, updatedAt: new Date() },
      });
      return json({ published: true });
    }

    if (pathname === '/api/media' && request.method === 'POST') {
      const bytes = await request.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > 4 * 1024 * 1024) return deny(413, 'Choose a file under 4 MB.');
      const type = await fileTypeFromBuffer(bytes).catch(() => undefined);
      if (!type || mediaTypes[type.ext] !== type.mime) return deny(415, 'Choose a JPG, PNG, WebP, or PDF.');
      const key = `${crypto.randomUUID()}.${type.ext}`;
      await getMediaStore().set(key, bytes);
      return json({ path: `/api/media/${key}` }, 201);
    }

    return deny(405, 'Method not allowed.');
  } catch {
    return deny(503, 'The portfolio service is temporarily unavailable. Please try again.');
  }
}

export const config = { path: ['/api/portfolio', '/api/owner', '/api/media', '/api/media/:file'] };
