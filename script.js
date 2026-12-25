const smileTrigger = document.querySelector('.smile-trigger');
const year = document.querySelector('#year');
const projectsGrid = document.querySelector('#projects-grid');
const projectLoadError = document.querySelector('#project-load-error');
const projectDialog = document.querySelector('.project-dialog');
const projectGallery = document.querySelector('#project-gallery');
const projectGalleryBackdrop = document.querySelector('#project-gallery-backdrop');
const projectGalleryImage = document.querySelector('#project-gallery-image');
const galleryIndicators = document.querySelector('#gallery-indicators');
const galleryPrev = document.querySelector('#gallery-prev');
const galleryNext = document.querySelector('#gallery-next');
const projectDetailStatus = document.querySelector('#project-detail-status');
const projectDetailTitle = document.querySelector('#project-detail-title');
const projectDetailLanguage = document.querySelector('#project-detail-language');
const projectDetailDescription = document.querySelector('#project-detail-description');
const projectDetailTags = document.querySelector('#project-detail-tags');
const projectDetailActions = document.querySelector('#project-detail-actions');
const qrDialog = document.querySelector('.qr-dialog');
const qrTitle = document.querySelector('#qr-title');
const qrImage = document.querySelector('#qr-image');
const qrNote = document.querySelector('#qr-note');
let smileAnimation;
let galleryTimer;
let galleryImages = [];
let activeGalleryIndex = 0;
let galleryZoomed = false;
let galleryDragging = false;
let galleryDragMoved = false;
let galleryOffset = { x: 0, y: 0 };
let galleryDragOrigin = { x: 0, y: 0 };
let galleryPointerStart = { x: 0, y: 0 };

const galleryInterval = 3600;
const galleryZoomScale = 2;

if (year) year.textContent = new Date().getFullYear();

smileTrigger?.addEventListener('click', () => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const transform = getComputedStyle(smileTrigger).transform;
  const matrix = transform === 'none' ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
  const rotation = (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
  const scaleX = Math.hypot(matrix.a, matrix.b) || 1;
  const scaleY = Math.hypot(matrix.c, matrix.d) || 1;
  let finalRotation = Math.ceil(rotation / 360) * 360;
  if (finalRotation - rotation < 300) finalRotation += 360;

  smileAnimation?.cancel();
  smileAnimation = smileTrigger.animate([
    { transform: `rotate(${rotation}deg) scale(${scaleX}, ${scaleY})` },
    { transform: `rotate(${finalRotation}deg) scale(${scaleX}, ${scaleY})` },
  ], {
    duration: 800,
    easing: 'cubic-bezier(.2,.8,.2,1)',
  });
});

function appendTags(container, tags = []) {
  container.replaceChildren();
  tags.forEach((tagText) => {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = tagText;
    container.append(tag);
  });
}

function getProjectImages(project) {
  return (project.images ?? []).map((image) => (
    typeof image === 'string' ? { src: image } : image
  ));
}

function getProjectLink(project) {
  if (project.link?.href) return project.link;
  if (project.action?.type === 'link' && project.action.href) return project.action;
  return null;
}

function getProjectPlatforms(project) {
  if (Array.isArray(project.platforms)) return project.platforms;
  if (project.action?.type === 'qr') return project.action.codes ?? [];
  return [];
}

function getProjectStatus(project) {
  if (project.status) return project.status;
  if (project.action?.type === 'development') return '开发中';
  if (project.action?.type === 'qr') return '可扫码体验';
  if (project.action?.type === 'link') return '开源项目';
  return '';
}

function createProjectCard(project, index) {
  const card = document.createElement('button');
  card.className = 'work-card project-card';
  card.type = 'button';
  card.setAttribute('aria-haspopup', 'dialog');

  const cardTop = document.createElement('span');
  cardTop.className = 'card-top';
  const number = document.createElement('span');
  number.className = 'card-number';
  number.textContent = String(index + 1).padStart(2, '0');
  cardTop.append(number);

  const visual = document.createElement('span');
  visual.className = 'project-visual';
  visual.style.backgroundColor = project.visualBackground ?? '#101419';
  const cover = document.createElement('img');
  cover.src = project.cover ?? '';
  cover.alt = '';
  cover.loading = 'lazy';
  visual.append(cover);

  const copy = document.createElement('span');
  copy.className = 'card-copy';
  const summary = document.createElement('span');
  summary.className = 'project-status';
  summary.textContent = project.summary ?? '';
  const title = document.createElement('span');
  title.className = 'project-title';
  title.textContent = project.name ?? '';
  const description = document.createElement('span');
  description.className = 'project-description';
  description.innerHTML = project.description ?? '';
  const tags = document.createElement('span');
  tags.className = 'tag-row';
  appendTags(tags, project.tags);
  copy.append(summary, title, description, tags);
  card.append(cardTop, visual, copy);
  card.addEventListener('click', () => openProjectDialog(project));
  return card;
}

function renderGalleryImage(index) {
  activeGalleryIndex = index;
  galleryDragging = false;
  galleryDragMoved = false;
  galleryOffset = { x: 0, y: 0 };
  const image = galleryImages[index];
  projectGalleryBackdrop.src = '';
  projectGalleryBackdrop.src = image.src;
  projectGalleryImage.src = '';
  projectGalleryImage.src = image.src;
  updateGalleryZoom();
  galleryIndicators.querySelectorAll('.gallery-indicator').forEach((indicator, indicatorIndex) => {
    const selected = indicatorIndex === index;
    indicator.classList.toggle('is-active', selected);
    indicator.setAttribute('aria-current', String(selected));
  });
}

function scheduleGallery(delay = galleryInterval) {
  window.clearTimeout(galleryTimer);
  if (galleryImages.length < 2) return;
  galleryTimer = window.setTimeout(() => {
    renderGalleryImage((activeGalleryIndex + 1) % galleryImages.length);
    scheduleGallery();
  }, delay);
}

function updateGalleryZoom() {
  projectGallery.classList.toggle('is-zoomed', galleryZoomed);
  projectGallery.classList.toggle('is-dragging', galleryDragging);
  projectDialog.classList.toggle('is-gallery-zoomed', galleryZoomed);
  projectGalleryImage.style.transform = `translate3d(${galleryOffset.x}px, ${galleryOffset.y}px, 0) scale(${galleryZoomed ? galleryZoomScale : 1})`;
}

function resetGalleryZoom() {
  galleryZoomed = false;
  galleryDragging = false;
  galleryOffset = { x: 0, y: 0 };
  updateGalleryZoom();
}

function toggleGalleryZoom() {
  galleryZoomed = !galleryZoomed;
  galleryOffset = { x: 0, y: 0 };
  galleryDragging = false;
  updateGalleryZoom();
  if (galleryZoomed) window.clearTimeout(galleryTimer);
  else scheduleGallery();
}

function clampGalleryOffset(x, y) {
  const bounds = projectGallery.getBoundingClientRect();
  const maxX = Math.max(0, (projectGalleryImage.offsetWidth * galleryZoomScale - bounds.width) / 2);
  const maxY = Math.max(0, (projectGalleryImage.offsetHeight * galleryZoomScale - bounds.height) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  };
}

function moveGallery(direction) {
  if (galleryImages.length < 2) return;
  const nextIndex = (activeGalleryIndex + direction + galleryImages.length) % galleryImages.length;
  renderGalleryImage(nextIndex);
  scheduleGallery(galleryInterval * 2);
}

function openQrDialog(project, platform) {
  qrTitle.textContent = `${project.name}`;
  qrImage.src = '';
  qrImage.src = platform.qrImage ?? platform.image;
  qrImage.alt = '';
  qrNote.textContent = platform.caption ?? `${platform.name} 扫码体验`;
  qrDialog.showModal();
}

function renderProjectActions(project) {
  projectDetailActions.replaceChildren();

  const linkConfig = getProjectLink(project);
  if (linkConfig?.href) {
    const link = document.createElement('a');
    link.className = 'project-action-link';
    link.href = linkConfig.href;
    link.target = linkConfig.target ?? '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${linkConfig.label ?? '打开项目链接'} ↗`;
    projectDetailActions.append(link);
  }

  getProjectPlatforms(project).forEach((platform) => {
    const button = document.createElement('button');
    button.className = 'project-platform-button';
    button.type = 'button';
    button.textContent = platform.name;
    button.addEventListener('click', () => openQrDialog(project, platform));
    projectDetailActions.append(button);
  });
}

function openProjectDialog(project) {
  galleryImages = getProjectImages(project);
  activeGalleryIndex = 0;
  galleryIndicators.replaceChildren();
  galleryImages.forEach((_, index) => {
    const indicator = document.createElement('span');
    indicator.className = 'gallery-indicator';
    indicator.setAttribute('aria-current', 'false');
    galleryIndicators.append(indicator);
  });
  galleryPrev.hidden = galleryImages.length < 2;
  galleryNext.hidden = galleryImages.length < 2;

  const status = getProjectStatus(project);
  projectDetailStatus.textContent = status;
  projectDetailStatus.hidden = !status;
  projectDetailTitle.textContent = project.name ?? '';
  projectDetailLanguage.textContent = Array.isArray(project.language)
    ? project.language.join('、')
    : project.language ?? '待补充';
  projectDetailDescription.innerHTML = project.detailDescription ?? '';
  appendTags(projectDetailTags, project.tags);
  renderProjectActions(project);

  if (galleryImages.length) renderGalleryImage(0);
  projectDialog.showModal();
  scheduleGallery();
}

async function loadProjects() {
  try {
    const response = await fetch('./projects.json');
    if (!response.ok) throw new Error(`Project config request failed: ${response.status}`);
    const projects = await response.json();
    projectsGrid.replaceChildren(...projects.map(createProjectCard));
  } catch (error) {
    console.error('Unable to load project configuration.', error);
    projectLoadError.hidden = false;
  }
}

loadProjects();

projectDialog?.addEventListener('close', () => {
  window.clearTimeout(galleryTimer);
  resetGalleryZoom();
});
galleryPrev?.addEventListener('click', () => moveGallery(-1));
galleryNext?.addEventListener('click', () => moveGallery(1));
projectGallery?.addEventListener('click', (event) => {
  if (galleryDragMoved) {
    galleryDragMoved = false;
    return;
  }
  if (event.target.closest('.gallery-nav, .gallery-indicators')) return;
  toggleGalleryZoom();
});
projectGalleryImage?.addEventListener('pointerdown', (event) => {
  if (!galleryZoomed || event.button !== 0) return;
  galleryDragging = true;
  galleryDragMoved = false;
  galleryPointerStart = { x: event.clientX, y: event.clientY };
  galleryDragOrigin = {
    x: event.clientX - galleryOffset.x,
    y: event.clientY - galleryOffset.y,
  };
  projectGalleryImage.setPointerCapture(event.pointerId);
  updateGalleryZoom();
});
projectGalleryImage?.addEventListener('pointermove', (event) => {
  if (!galleryDragging) return;
  if (Math.hypot(event.clientX - galleryPointerStart.x, event.clientY - galleryPointerStart.y) > 3) {
    galleryDragMoved = true;
  }
  galleryOffset = clampGalleryOffset(
    event.clientX - galleryDragOrigin.x,
    event.clientY - galleryDragOrigin.y,
  );
  updateGalleryZoom();
});
projectGalleryImage?.addEventListener('pointerup', () => {
  if (!galleryDragging) return;
  galleryDragging = false;
  updateGalleryZoom();
});
projectGalleryImage?.addEventListener('pointercancel', () => {
  galleryDragging = false;
  galleryDragMoved = false;
  updateGalleryZoom();
});
projectDialog?.addEventListener('click', (event) => {
  if (event.target === projectDialog) projectDialog.close();
});

qrDialog?.addEventListener('click', (event) => {
  if (event.target === qrDialog) qrDialog.close();
});
