import i18next from './i18n.js';

function createInfoRow(label, value) {
  const li = document.createElement('li');
  const strong = document.createElement('strong');
  strong.textContent = `${label} : `;
  li.append(strong, document.createTextNode(String(value ?? 'N/A')));
  return li;
}

/**
 * Renders event details safely using DOM nodes (no HTML injection) into the container element.
 */
export function renderLocationInfoBox(container, info = {}, onClose) {
  const cleanName =
    typeof info.name === 'string' ? info.name.replace(/\s+\d+$/, '').trim() : 'N/A';

  const wrapper = document.createElement('div');
  wrapper.className = 'location-info';

  const header = document.createElement('div');
  header.className = 'location-info-header';

  const title = document.createElement('h2');
  title.textContent = cleanName;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'location-info-close';
  closeBtn.setAttribute('aria-label', i18next.t('close'));
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => {
    if (onClose) onClose();
  });

  header.append(title, closeBtn);

  const list = document.createElement('ul');
  const translatedType = info.categoryId
    ? i18next.t(info.categoryId, { defaultValue: info.type })
    : info.type;

  list.append(
    createInfoRow('ID', info.id ?? 'N/A'),
    createInfoRow(i18next.t('type'), translatedType ?? 'N/A'),
    createInfoRow(
      i18next.t('latitude'),
      typeof info.lat === 'number' ? info.lat.toFixed(4) : 'N/A'
    ),
    createInfoRow(
      i18next.t('longitude'),
      typeof info.lng === 'number' ? info.lng.toFixed(4) : 'N/A'
    )
  );

  wrapper.append(header, list);

  if (info.url && /^https?:\/\//i.test(info.url)) {
    const link = document.createElement('a');
    link.href = info.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'more-info';
    link.textContent = i18next.t('moreInfo');
    wrapper.appendChild(link);
  }

  container.replaceChildren(wrapper);
}

export default renderLocationInfoBox;
