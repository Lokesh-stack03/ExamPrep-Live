// Current Affairs & Subject PDFs. The CA_, GK_, GEO_, SCI_, MATH_ filename prefix decides the section.
let pdfs = [], pdfFilter = 'all';
const pdfList = document.querySelector('#pdflist');
const SUBJECT_LABELS = {
  CA: 'Current Affairs',
  GK: 'Static GK',
  GEO: 'Geography',
  SCI: 'Science',
  MATH: 'Maths'
};
const getPrefix = file => {
  const m = file.match(/^(CA|GK|GEO|SCI|MATH)_/i);
  return m ? m[1].toUpperCase() : 'CA';
};
const pdfTitle = file => file.replace(/^(CA|GK|GEO|SCI|MATH|SSC|RRB)_/i, '').replace(/\.pdf$/i, '').replace(/_/g, ' ');
const pdfSize = bytes => bytes < 1048576 ? Math.max(1, Math.round(bytes / 1024)) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';

function renderPdfs() {
  const list = pdfs.filter(p => pdfFilter === 'all' || getPrefix(p.file) === pdfFilter.toUpperCase());
  pdfList.innerHTML = list.map(p => {
    const tag = getPrefix(p.file);
    const label = SUBJECT_LABELS[tag] || tag;
    const href = p.dataUrl ? p.dataUrl : `/pdfs/${encodeURIComponent(p.file)}`;
    return `<div class="resource"><b>${pdfTitle(p.file)}</b><div class="pdfmeta"><span class="tag">${label} (${tag})</span>${pdfSize(p.size)}</div><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px;"><a href="view-pdf.html?file=${encodeURIComponent(p.file)}">View PDF &amp; Translate ↗</a><a href="${href}" download="${p.file}">Download PDF ↓</a></div></div>`;
  }).join('') || '<div class="empty">No PDFs available in this section yet.</div>';
}

document.querySelectorAll('#current-affairs .tab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#current-affairs .tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  pdfFilter = b.dataset.filter;
  renderPdfs();
}));

fetch('/api/pdfs')
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(list => { pdfs = list; renderPdfs(); })
  .catch(async () => {
    let local = [];
    try { local = JSON.parse(localStorage.getItem('exampath_pdfs') || '[]'); } catch {}
    try {
      const gh = await fetch('https://api.github.com/repos/Lokesh-stack03/ExamPrep-Live/contents/pdfs');
      if (gh.ok) {
        const items = await gh.json();
        const remote = (Array.isArray(items) ? items : [])
          .filter(x => x.name && x.name.toLowerCase().endsWith('.pdf'))
          .map(x => ({ file: x.name, size: x.size || 0, url: `pdfs/${encodeURIComponent(x.name)}` }));
        const seen = new Set(local.map(p => p.file));
        pdfs = [...local, ...remote.filter(r => !seen.has(r.file))];
        renderPdfs();
        return;
      }
    } catch {}
    pdfs = local;
    renderPdfs();
  });
