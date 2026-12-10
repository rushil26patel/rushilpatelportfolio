import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { content } from '../public/content.js';
import { render } from '../public/render.js';

const siteUrl = 'https://rushilpatelportfolio.netlify.app';
const files = (await readdir('public/assets')).map(name => `/assets/${name}`);
const markup = render(content, new Set(files));
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
const template = await readFile('public/index.html', 'utf8');
await writeFile('dist/index.html', template.replace(/%([A-Z_]+)%/g, (token, key) => key === 'SITE_URL' ? siteUrl : markup[key.toLowerCase()] ?? token));
await writeFile('dist/assets.js', `export const assets = new Set(${JSON.stringify(files)});\n`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${siteUrl}/sitemap.xml\n`);
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${siteUrl}/</loc></url></urlset>\n`);
await build({ entryPoints: ['admin/editor.js'], outfile: 'dist/admin/editor.js', bundle: true, minify: true, platform: 'browser', format: 'esm', target: 'es2022' });
