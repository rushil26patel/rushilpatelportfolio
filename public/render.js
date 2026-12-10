export function escape(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

export function safeLink(value = '') {
  return /^(https:\/\/[^\s]+|mailto:[^\s]+|\/(?!\/)[\w./-]+)$/.test(value) ? escape(value) : '';
}

const links = [['home', 'Home'], ['about', 'About'], ['experience', 'Experience'], ['projects', 'Projects'], ['education', 'Education'], ['skills', 'Skills'], ['certifications', 'Certifications'], ['contact', 'Contact']];
const pills = items => items.length ? `<div class="pills">${items.map(item => `<span>${escape(item)}</span>`).join('')}</div>` : '';
const list = items => items.length ? `<ul>${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>` : '';
const section = (id, title, body) => `<section id="${id}" aria-labelledby="${id}-title"><div class="wrap split"><h2 id="${id}-title">${title}</h2><div>${body}</div></div></section>`;
const reference = (url, label, className = '') => safeLink(url) ? `<a class="${className}" href="${safeLink(url)}"${url.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escape(label)}</a>` : '';
const monthLabel = date => new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}-01T00:00:00Z`));

export function duration(start, end) {
  const now = new Date().toISOString().slice(0, 7);
  const monthIndex = date => Number(date.slice(0, 4)) * 12 + Number(date.slice(5));
  const months = Math.max(1, monthIndex(end || now) - monthIndex(start) + 1);
  return [months >= 12 ? `${Math.floor(months / 12)} yr` : '', months % 12 ? `${months % 12} mo` : ''].filter(Boolean).join(' ');
}

export function imageUrl(src, width) {
  return `/.netlify/images?url=${encodeURIComponent(src)}&w=${width}&fm=webp&q=82`;
}

export function render(data, available) {
  const { profile, about, experience, projects, education, skills, certifications, theme } = data;
  const hasFile = path => Boolean(path && (available.has(path) || /^\/api\/media\/[\w-]{36}\.(webp|jpg|png|pdf)$/.test(path)));
  const hasExperience = experience.length > 0 || education.length > 0;
  const nav = links.filter(([id]) => id === 'experience' ? hasExperience : !Array.isArray(data[id]) || data[id].length).map(([id, title]) => `<a href="#${id}"${id === 'home' ? ' aria-current="location"' : ''}>${title}</a>`).join('') + (hasFile(profile.resume) ? `<a href="${safeLink(profile.resume)}" download>Résumé</a>` : '');
  const image = (src, alt, className = '') => `<img class="${className}" alt="${escape(alt)}" loading="lazy" decoding="async" src="${safeLink(src)}"${src.endsWith('.webp') && !src.startsWith('/api/') ? ` srcset="${imageUrl(src, 360)} 360w, ${imageUrl(src, 720)} 720w" sizes="(max-width: 700px) 75vw, 380px"` : ''}>`;
  const gallery = (photos, artwork = false) => {
    const present = photos.filter(photo => hasFile(photo.src));
    return present.length ? `<div class="gallery${artwork ? ' gallery-project' : ''}" aria-label="Photographs">${present.map(photo => `<button type="button" class="photo" data-photo="${safeLink(photo.src)}" data-caption="${escape(photo.caption)}" aria-label="View photograph: ${escape(photo.caption)}">${image(photo.src, photo.caption)}<span>${escape(photo.caption)}</span></button>`).join('')}</div>` : '';
  };
  const background = hasFile(profile.cover) ? `<picture class="cover-picture">${profile.cover.startsWith('/assets/') ? `<source media="(max-width: 760px)" srcset="${imageUrl(profile.cover, 900)}"><source srcset="${imageUrl(profile.cover, 1920)}">` : ''}<img src="${safeLink(profile.cover)}" alt="" fetchpriority="high"></picture>` : '';
  const navMarkup = `<a class="brand" href="#home">${escape(profile.name)}</a><button class="menu-toggle" type="button" aria-label="Open menu" aria-controls="navigation" aria-expanded="false"><span></span><span></span></button><nav id="navigation" aria-label="Main navigation">${nav}</nav><button class="theme-toggle" type="button" aria-label="Toggle color mode" title="Toggle color mode"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20.5 14a8.7 8.7 0 0 1-10.6-10.6A8.7 8.7 0 1 0 20.5 14Z"/></svg></button>`;
  const hero = `<div id="cover" class="cover${background ? ' photographed' : ''}" style="--cover:${escape(theme.cover)}">${background}<div class="shade" aria-hidden="true"></div><div class="wrap hero"><h1>${escape(profile.name)}</h1><p class="role">${escape(profile.title)}</p><p class="lede">${escape(profile.tagline)}</p><div class="buttons"><a class="btn primary" href="#contact">Contact Me <span aria-hidden="true">↗</span></a>${reference(profile.linkedin, 'LinkedIn ↗', 'btn')}${hasFile(profile.resume) ? `<a class="btn" href="${safeLink(profile.resume)}" download>Résumé ↓</a>` : ''}</div></div><a class="hero-index" href="#about" aria-label="Scroll to About">Scroll to explore <span aria-hidden="true">↓</span></a></div>`;
  const aboutMarkup = about.length ? section('about', 'About', `<div class="intro">${escape(about[0])}</div><div class="prose">${about.slice(1).map(paragraph => `<p>${escape(paragraph)}</p>`).join('')}</div><div class="facts-row${hasFile(profile.photo) ? ' has-portrait' : ''}"><dl class="facts"><div><dt>Based in</dt><dd>${escape(profile.location)}</dd></div><div><dt>Studying</dt><dd>${escape(profile.studying)}</dd></div></dl>${hasFile(profile.photo) ? image(profile.photo, profile.name, 'portrait') : ''}<dl class="facts"><div><dt>LinkedIn</dt><dd>${reference(profile.linkedin, 'Connect ↗')}</dd></div><div><dt>Contact</dt><dd>${reference(`mailto:${profile.email}`, profile.email)}</dd></div></dl></div>`) : '';
  const academicExperience = education.map(item => `<article class="education-row"><p class="project-label">Education</p><h3>${escape(item.subject)} at ${escape(item.school)}</h3>${item.status ? `<p class="meta">${escape(item.status)}</p>` : ''}</article>`).join('');
  const experienceMarkup = hasExperience ? section('experience', 'Experience', `<div class="ruled">${experience.map(group => `<article class="organization"><div class="org-heading">${hasFile(group.logo) ? image(group.logo, '', 'org-logo') : ''}<h3>${reference(group.linkedin, group.organization + ' ↗') || escape(group.organization)}</h3></div>${group.roles.map(role => `<div class="experience-row"><p class="when">${monthLabel(role.start)} – ${role.end ? monthLabel(role.end) : 'Present'}<br><span data-start="${escape(role.start)}" data-end="${escape(role.end)}">${duration(role.start, role.end)}</span></p><div><h4>${escape(role.title)}</h4><p class="meta">${escape(role.location)}${role.arrangement ? ` · ${escape(role.arrangement)}` : ''}</p><details><summary>Role details</summary><div class="prose"><p>${escape(role.description)}</p>${list(role.responsibilities)}</div></details>${gallery(role.photos)}</div></div>`).join('')}</article>`).join('')}${academicExperience}</div>`) : '';
  const projectsMarkup = projects.length ? section('projects', 'Projects', `<div class="ruled">${projects.map((project, index) => `<article class="project"><div class="project-label"><span>${String(index + 1).padStart(2, '0')}</span>${escape(project.kicker || project.location)}</div><h3>${escape(project.title)}</h3><p class="meta">${[project.location, project.date].filter(Boolean).map(escape).join(' · ')}</p><div class="prose"><p>${escape(project.description)}</p>${project.responsibilities.length ? `<details><summary>Project details</summary>${list(project.responsibilities)}</details>` : ''}</div>${gallery(project.photos, true)}${pills(project.skills)}</article>`).join('')}</div>`) : '';
  const educationMarkup = education.length ? section('education', 'Education', `<div class="ruled">${education.map(item => `<article class="education-row"><h3>${escape(item.school)}</h3><p>${escape(item.subject)}</p><p class="meta">${escape(item.status)}</p></article>`).join('')}</div>`) : '';
  const skillsMarkup = skills.length ? section('skills', 'Skills', `<div class="skills">${skills.map(group => `<div><h3>${escape(group.category)}</h3>${pills(group.items)}</div>`).join('')}</div>`) : '';
  const certsMarkup = certifications.length ? section('certifications', 'Certifications', `<div class="ruled">${certifications.map(item => `<article class="education-row"><h3>${escape(item.name)}</h3><p>${escape(item.issuer)}</p><p class="meta">${[item.date, item.credential && `Credential ID: ${item.credential}`].filter(Boolean).map(escape).join(' · ')}</p><div class="cert-links">${reference(item.link, 'Verify credential ↗')}${hasFile(item.file) ? reference(item.file, 'View certificate ↗') : ''}</div></article>`).join('')}</div>`) : '';
  const contact = `<h2 id="contact-title">Let’s get in touch.</h2><div class="contact-links">${reference(`mailto:${profile.email}`, profile.email)}${reference(profile.linkedin, 'LinkedIn')}</div>`;
  const footer = `<span>© ${new Date().getFullYear()} ${escape(profile.name)}</span><a href="#home">Back to top ↑</a>`;
  return { nav: navMarkup, hero, sections: aboutMarkup + experienceMarkup + projectsMarkup + educationMarkup + skillsMarkup + certsMarkup, contact, footer };
}
