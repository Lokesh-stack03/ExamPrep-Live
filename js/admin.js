// Admin page: sends PDFs to /api/pdfs if available, or falls back to localStorage on static hosting (GitHub Pages).
const PART_BYTES = 4 * 1024 * 1024, MAX_BYTES = 19 * 1024 * 1024;
const LOCAL_SECRET_KEY = 'f374676f6bfed339317fe25c3dc0792bb009b8d5';
const keyInput = document.querySelector('#key'),
      subjectInput = document.querySelector('#subject'),
      fileInput = document.querySelector('#file'),
      message = document.querySelector('#message'),
      uploaded = document.querySelector('#uploaded'),
      button = document.querySelector('#uploadform button');

const show = (text, ok) => {
  message.hidden = false;
  message.className = ok ? 'callout' : 'notice';
  message.textContent = text;
};

const getLocalPdfs = () => {
  try { return JSON.parse(localStorage.getItem('exampath_pdfs') || '[]'); }
  catch { return []; }
};
const setLocalPdfs = list => localStorage.setItem('exampath_pdfs', JSON.stringify(list));

async function send(method, file, query = '', body) {
  const r = await fetch('/api/pdfs/' + encodeURIComponent(file) + query, {
    method,
    body,
    headers: { 'x-admin-key': keyInput.value.trim(), 'content-type': 'application/pdf' }
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || 'Server error');
  return data.message;
}

function renderList(list) {
  uploaded.innerHTML = list.map(p =>
    `<div class="uploadedrow"><span>${p.file}</span><button class="close" type="button" data-file="${p.file}">Delete</button></div>`
  ).join('') || '<p class="muted">No PDFs uploaded yet.</p>';
}

async function loadUploaded() {
  try {
    const r = await fetch('/api/pdfs');
    if (!r.ok) throw new Error();
    renderList(await r.json());
  } catch {
    renderList(getLocalPdfs());
  }
}

document.querySelector('#uploadform').addEventListener('submit', async e => {
  e.preventDefault();
  const file = fileInput.files[0];
  if (!file) return;
  let name = file.name.replace(/\.pdf$/i, '.pdf');
  const prefix = subjectInput.value;
  if (prefix && !/^(CA|GK|GEO|SCI|MATH)_/i.test(name)) {
    name = prefix + name;
  }
  if (!/^(CA|GK|GEO|SCI|MATH)_/i.test(name)) {
    return show('Please prefix the filename with CA_, GK_, GEO_, SCI_, or MATH_ (or select a Subject Section).', false);
  }
  if (file.size > MAX_BYTES) return show('The file is larger than 19 MB.', false);

  button.disabled = true;
  const parts = Math.max(1, Math.ceil(file.size / PART_BYTES));
  try {
    let done;
    for (let i = 0; i < parts; i++) {
      show(`Uploading… ${Math.round(i / parts * 100)}%`, true);
      done = await send('POST', name, `?part=${i}&parts=${parts}`, file.slice(i * PART_BYTES, (i + 1) * PART_BYTES));
    }
    show(done, true);
    fileInput.value = '';
  } catch {
    // Fallback to localStorage for static hosting (GitHub Pages)
    if (keyInput.value.trim() !== LOCAL_SECRET_KEY) {
      button.disabled = false;
      return show('Invalid secret key.', false);
    }
    const reader = new FileReader();
    reader.onload = () => {
      const list = getLocalPdfs().filter(p => p.file !== name);
      list.unshift({ file: name, size: file.size, dataUrl: reader.result });
      setLocalPdfs(list);
      show(`Uploaded ${name} to ${name.split('_')[0]} section!`, true);
      fileInput.value = '';
      button.disabled = false;
      loadUploaded();
    };
    reader.readAsDataURL(file);
    return;
  }
  button.disabled = false;
  loadUploaded();
});

uploaded.addEventListener('click', async e => {
  const file = e.target.dataset.file;
  if (!file) return;
  if (!keyInput.reportValidity() || !confirm(`Delete ${file}? This cannot be undone.`)) return;
  try {
    show(await send('DELETE', file), true);
  } catch {
    if (keyInput.value.trim() !== LOCAL_SECRET_KEY) return show('Invalid secret key.', false);
    setLocalPdfs(getLocalPdfs().filter(p => p.file !== file));
    show(`Deleted ${file}.`, true);
  }
  loadUploaded();
});

loadUploaded();
