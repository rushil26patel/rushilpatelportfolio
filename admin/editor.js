import { acceptInvite, getUser, handleAuthCallback, login, logout, requestPasswordRecovery, updateUser } from '@netlify/identity';
import { content } from '../public/content.js';

const byId = id => document.getElementById(id);
const auth = byId('auth-status');
const status = byId('edit-status');
const fields = byId('edit-fields');
const preview = byId('preview-dialog');
const frame = byId('preview-frame');
const signIn = byId('login');
const passwordForm = byId('set-password');
const text = (key, label, type = 'text') => ({ key, label, type });
const file = (key, label, accept) => ({ key, label, type: 'file', accept });
const textList = (key, label, paragraphs = false) => text(key, label, paragraphs ? 'paragraphs' : 'lines');
const collection = (key, label, singular, fields) => ({ key, label, singular, type: 'collection', fields });
const photoFields = [file('src', 'Photograph', 'image'), text('caption', 'Caption')];
const photos = collection('photos', 'Photographs', 'Photograph', photoFields);
const layouts = [
  ['Homepage and contact', 'profile', [text('name', 'Name'), text('initials', 'Initials'), text('title', 'Professional title'), text('tagline', 'Tagline'), text('location', 'Location'), text('studying', 'Studying'), text('linkedin', 'LinkedIn', 'url'), text('email', 'Contact email', 'email'), file('photo', 'Profile photograph', 'image'), file('cover', 'Homepage cover photograph', 'image'), file('resume', 'Résumé PDF', 'pdf')]],
  ['About', null, [textList('about', 'About text (separate paragraphs with a blank line)', true)]],
  ['Experience', null, [collection('experience', 'Organizations', 'Organization', [text('organization', 'Organization name'), text('linkedin', 'Organization LinkedIn', 'url'), file('logo', 'Organization logo', 'image'), collection('roles', 'Positions', 'Position', [text('title', 'Position title'), text('start', 'Start month', 'month'), text('end', 'End month (blank for Present)', 'month'), text('location', 'Location'), text('arrangement', 'Work arrangement'), text('description', 'Description', 'textarea'), textList('responsibilities', 'Responsibilities (one per line)'), photos])])]],
  ['Projects', null, [collection('projects', 'Projects', 'Project', [text('title', 'Project title'), text('kicker', 'Project label'), text('location', 'Location'), text('date', 'Date or date range'), text('description', 'Description', 'textarea'), textList('responsibilities', 'Details (one per line)'), textList('skills', 'Skills (one per line)'), photos])]],
  ['Education', null, [collection('education', 'Education entries', 'Education entry', [text('school', 'School'), text('subject', 'Field of study'), text('status', 'Status')])]],
  ['Skills', null, [collection('skills', 'Skill groups', 'Skill group', [text('category', 'Category'), textList('items', 'Skills (one per line)')])]],
  ['Certifications', null, [collection('certifications', 'Certifications', 'Certification', [text('name', 'Certificate name'), text('issuer', 'Issuing organization'), text('date', 'Issue date', 'date'), text('credential', 'Credential ID'), text('link', 'Verification link', 'url'), file('file', 'Certificate photo or PDF', 'both')])]],
  ['Colors and branding', 'theme', [text('light', 'Light background', 'color'), text('lightText', 'Light mode text', 'color'), text('dark', 'Dark background', 'color'), text('darkText', 'Dark mode text', 'color'), text('cover', 'Hero background', 'color')]],
];

let draft, inviteToken, dirty = false, uploads = 0;

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function button(label, onClick, disabled = false) {
  const node = element('button', label, 'btn');
  node.type = 'button';
  node.onclick = onClick;
  node.disabled = disabled;
  return node;
}

function setDirty() {
  dirty = true;
  status.textContent = 'Unpublished changes';
}

async function request(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || 'The portfolio service is unavailable.');
  }
  return response.json();
}

async function optimize(fileToUpload) {
  if (!fileToUpload.type.startsWith('image/')) return fileToUpload;
  const bitmap = await createImageBitmap(fileToUpload);
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise(resolve => canvas.toBlob(result => resolve(result || fileToUpload), 'image/webp', .86));
  } finally { bitmap.close(); }
}

function fileControl(field, value) {
  const wrapper = element('div', '', 'edit-file');
  const row = element('label', field.label);
  const current = element('small', value[field.key] || 'No file selected');
  const input = element('input');
  input.type = 'file';
  input.accept = { image: 'image/jpeg,image/png,image/webp', pdf: 'application/pdf', both: 'image/jpeg,image/png,image/webp,application/pdf' }[field.accept];
  const remove = button('Remove file', () => {
    value[field.key] = '';
    current.textContent = 'No file selected';
    remove.disabled = true;
    setDirty();
  }, !value[field.key]);
  input.onchange = async () => {
    const chosen = input.files[0];
    if (!chosen) return;
    input.disabled = true;
    uploads++;
    status.textContent = 'Uploading file…';
    try {
      if (!input.accept.split(',').includes(chosen.type)) throw new Error('Choose a supported image or PDF for this field.');
      const body = await optimize(chosen);
      if (body.size > 4 * 1024 * 1024) throw new Error('Choose a file under 4 MB after optimization.');
      const result = await request('/api/media', { method: 'POST', body });
      value[field.key] = result.path;
      current.textContent = chosen.name;
      remove.disabled = false;
      setDirty();
    } catch (error) { status.textContent = error.message; }
    finally { uploads--; input.disabled = false; input.value = ''; }
  };
  row.append(input, current);
  const actions = element('div', '', 'admin-actions');
  actions.append(remove);
  wrapper.append(row, actions);
  return wrapper;
}

function group(definitions, value) {
  const wrapper = element('div', '', 'edit-group');
  for (const field of definitions) {
    if (field.type === 'collection') {
      const container = element('div', '', 'edit-group');
      const items = value[field.key];
      function redraw() {
        const previous = document.activeElement;
        container.replaceChildren(element('h3', field.label));
        items.forEach((item, index) => {
          const block = element('fieldset', '', 'edit-item');
          const itemName = item.title || item.name || item.school || item.category || item.organization || item.caption;
          block.append(element('legend', itemName || `${field.singular} ${index + 1}`), group(field.fields, item));
          const controls = element('div', '', 'admin-actions');
          function move(offset) {
            const target = index + offset;
            [items[index], items[target]] = [items[target], items[index]];
            setDirty();
            redraw();
            container.querySelectorAll(':scope > fieldset')[target]?.querySelector('input, textarea, button')?.focus();
          }
          controls.append(button('Move up', () => move(-1), index === 0), button('Move down', () => move(1), index === items.length - 1), button('Remove', () => {
            items.splice(index, 1);
            setDirty();
            redraw();
          }));
          block.append(controls);
          container.append(block);
        });
        const add = button(`Add ${field.singular.toLowerCase()}`, () => {
          items.push(Object.fromEntries(field.fields.map(child => [child.key, ['collection', 'lines', 'paragraphs'].includes(child.type) ? [] : ''])));
          setDirty();
          redraw();
          container.querySelector(':scope > fieldset:last-of-type input, :scope > fieldset:last-of-type textarea')?.focus();
        });
        container.append(add);
        if (previous && !previous.isConnected) add.focus();
      }
      redraw();
      wrapper.append(container);
      continue;
    }
    if (field.type === 'file') { wrapper.append(fileControl(field, value)); continue; }
    const label = element('label', field.label);
    const multi = ['textarea', 'lines', 'paragraphs'].includes(field.type);
    const input = element(multi ? 'textarea' : 'input');
    if (multi) input.rows = field.type === 'paragraphs' ? 12 : 3;
    else input.type = field.type;
    input.value = Array.isArray(value[field.key]) ? value[field.key].join(field.type === 'paragraphs' ? '\n\n' : '\n') : value[field.key];
    input.oninput = () => {
      if (field.type === 'paragraphs') value[field.key] = input.value.split(/\n\s*\n/).map(item => item.trim()).filter(Boolean);
      else if (field.type === 'lines') value[field.key] = input.value.split('\n').map(item => item.trim()).filter(Boolean);
      else value[field.key] = input.value;
      setDirty();
    };
    label.append(input);
    wrapper.append(label);
  }
  return wrapper;
}

async function openEditor() {
  const user = await getUser();
  if (!user) { signIn.hidden = false; auth.textContent = 'Sign in with your invited Netlify Identity account.'; return; }
  if (!user.roles?.includes('portfolio-owner')) {
    auth.textContent = 'This account does not have the portfolio-owner role.';
    auth.append(' ', button('Sign out', async () => { await logout(); location.reload(); }));
    return;
  }
  const { document: saved } = await request('/api/owner');
  draft = saved || structuredClone(content);
  for (const [title, key, definitions] of layouts) {
    const panel = element('details', '', 'edit-panel');
    panel.open = key === 'profile';
    panel.append(element('summary', title), group(definitions, key ? draft[key] : draft));
    fields.append(panel);
  }
  signIn.hidden = true;
  auth.textContent = '';
  byId('editor').hidden = false;
}

signIn.onsubmit = async event => {
  event.preventDefault();
  const credentials = new FormData(signIn);
  try {
    await login(credentials.get('email').trim(), credentials.get('password'));
    signIn.reset();
    signIn.hidden = true;
    await openEditor();
  } catch (error) {
    signIn.hidden = false;
    auth.textContent = error.status === 400 || error.status === 401 ? 'Email or password was not accepted.' : 'Sign-in or dashboard access is unavailable. Try again shortly.';
  }
};

byId('recovery').onclick = async () => {
  const email = signIn.elements.email;
  if (!email.reportValidity()) return;
  try {
    await requestPasswordRecovery(email.value.trim());
    auth.textContent = 'If this account can receive a reset email, check your inbox.';
  } catch { auth.textContent = 'Password recovery is unavailable. Please try again later.'; }
};

passwordForm.onsubmit = async event => {
  event.preventDefault();
  const password = new FormData(passwordForm).get('password');
  try {
    if (inviteToken) await acceptInvite(inviteToken, password);
    else await updateUser({ password });
    passwordForm.reset();
    passwordForm.hidden = true;
    inviteToken = undefined;
    await openEditor();
  } catch { auth.textContent = 'The password could not be set. Check the invitation or recovery link and try again.'; }
};

byId('sign-out').onclick = async () => {
  try { await logout(); location.reload(); }
  catch { status.textContent = 'Could not sign out. Please try again.'; }
};

byId('preview').onclick = () => {
  if (uploads) { status.textContent = 'Wait for the upload to finish before previewing.'; return; }
  if (!draft.experience.every(group => group.roles.every(role => /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(role.start)))) {
    status.textContent = 'Every position needs a start month before previewing.';
    return;
  }
  frame.src = '/?preview=1';
  preview.showModal();
};
addEventListener('message', event => {
  if (event.origin === location.origin && event.source === frame.contentWindow && event.data?.type === 'portfolio-preview-ready') {
    frame.contentWindow.postMessage({ type: 'portfolio-preview', document: draft }, location.origin);
  }
});
byId('close-preview').onclick = () => preview.close();
preview.addEventListener('close', () => frame.removeAttribute('src'));

fields.onsubmit = event => event.preventDefault();
byId('publish').onclick = async event => {
  if (uploads) { status.textContent = 'Wait for the upload to finish before publishing.'; return; }
  const publish = event.currentTarget;
  publish.disabled = true;
  fields.inert = true;
  status.textContent = 'Publishing…';
  try {
    await request('/api/portfolio', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
    dirty = false;
    status.textContent = 'Published. Visitors can now see the updated portfolio.';
  } catch (error) { status.textContent = error.message; }
  finally { fields.inert = false; publish.disabled = false; }
};

addEventListener('beforeunload', event => { if (dirty) event.preventDefault(); });

try {
  const callback = await handleAuthCallback();
  if (callback?.type === 'invite' || callback?.type === 'recovery') {
    if (callback.type === 'invite') inviteToken = callback.token;
    passwordForm.hidden = false;
    auth.textContent = 'Set a password to continue.';
  } else await openEditor();
} catch {
  auth.textContent = 'The sign-in session or email link could not be verified.';
  signIn.hidden = false;
}
