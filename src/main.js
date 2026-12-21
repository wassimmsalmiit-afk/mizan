import './style.css'

const offers = [
  { id: 1, initials: 'N', company: 'Nova Conseil', title: 'Assistant administratif H/F', city: 'Montreuil (93)', contract: 'CDI', salary: '26–29 k€', posted: 'Il y a 2 jours', tags: ['Télétravail partiel', 'Débutant accepté', 'Tenue à confirmer'], type: ['remote', 'entry'], color: 'mint' },
  { id: 2, initials: 'S', company: 'Solis Énergie', title: 'Conseiller clientèle H/F', city: 'Saint-Denis (93)', contract: 'CDD', salary: '24–27 k€', posted: 'Il y a 4 jours', tags: ['Débutant accepté', 'Politique vestimentaire publiée'], type: ['entry', 'dress'], color: 'sand' },
  { id: 3, initials: 'A', company: 'Atlas RH', title: 'Gestionnaire de paie junior', city: 'Paris 11e', contract: 'CDI', salary: '30–33 k€', posted: 'Il y a 1 semaine', tags: ['2 jours télétravail', 'Formation interne'], type: ['remote'], color: 'blue' },
  { id: 4, initials: 'L', company: 'LogiPlus', title: 'Préparateur de commandes', city: 'Bobigny (93)', contract: 'Intérim', salary: '12,40 €/h', posted: 'Il y a 1 semaine', tags: ['Débutant accepté', 'Horaires fixes'], type: ['entry'], color: 'rose' },
]

const state = { filter: 'all', query: '', saved: new Set(), page: 'jobs' }
const app = document.querySelector('#app')

const icon = (name) => ({ radar:'⌖', heart:'♡', file:'▤', chart:'↗', user:'◉', bell:'♧', search:'⌕', pin:'⌖' }[name] || '·')

function render() {
  const filtered = offers.filter(o => {
    const q = state.query.toLowerCase()
    const matchesQuery = [o.title, o.company, o.city, ...o.tags].join(' ').toLowerCase().includes(q)
    const matchesFilter = state.filter === 'all' || o.type.includes(state.filter)
    return matchesQuery && matchesFilter
  })
  const titles = { jobs: 'Job Radar', saved: 'Mes favoris', cv: 'CV Studio', business: 'Business Radar', profile: 'Mon profil' }
  app.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <a class="brand" href="#" aria-label="MIZAN accueil"><span class="brand-mark">M</span><span>MIZAN</span></a>
        <div class="nav-caption">ESPACE PERSONNEL</div>
        <nav class="nav">
          ${navItem('jobs','radar','Job Radar')}
          ${navItem('saved','heart','Mes favoris', state.saved.size ? state.saved.size : '')}
          ${navItem('cv','file','CV Studio')}
          <div class="nav-caption nav-spacer">DÉVELOPPEMENT</div>
          ${navItem('business','chart','Business Radar')}
          ${navItem('profile','user','Mon profil')}
        </nav>
        <div class="sidebar-bottom">
          <div class="premium-card"><span class="premium-kicker">BIENTÔT DISPONIBLE</span><strong>Ouvrez le champ des possibles.</strong><p>Des outils avancés pour vos projets et vos candidatures.</p><button class="button button-dark button-small" data-action="premium">Découvrir Premium <span>↗</span></button></div>
          <div class="account"><div class="avatar">W</div><div><strong>Mon espace</strong><small>Compte découverte</small></div><span class="more">···</span></div>
        </div>
      </aside>
      <main class="main">
        <header class="topbar"><div class="breadcrumb">Espace personnel <span>/</span> <strong>${titles[state.page]}</strong></div><div class="top-actions"><span class="location-label">⌖ &nbsp; France · Île-de-France</span><button class="icon-button" aria-label="Notifications" data-action="notifications">♧</button><div class="avatar">W</div></div></header>
        <div class="content">
          ${state.page === 'jobs' ? jobsPage(filtered) : otherPage(state.page)}
        </div>
      </main>
    </div>
    <div id="toast" class="toast" role="status" aria-live="polite"></div>
    <dialog id="filters-dialog" class="dialog"><form method="dialog"><div class="dialog-head"><div><span class="eyebrow">PERSONNALISER</span><h2>Affiner votre recherche</h2></div><button class="icon-button" aria-label="Fermer">×</button></div><p class="dialog-copy">Choisissez les informations qui comptent pour vous. Les éléments liés aux politiques des employeurs doivent être confirmés directement auprès d'eux.</p><label>Type de contrat<select id="contract"><option>Tous les contrats</option><option>CDI</option><option>CDD</option><option>Alternance</option><option>Intérim</option><option>Freelance</option></select></label><label>Distance maximale<select><option>20 km</option><option>5 km</option><option>10 km</option><option>50 km</option></select></label><label>Préférence de travail<select><option>Sans préférence</option><option>Télétravail possible</option><option>Politique vestimentaire publiée</option></select></label><div class="dialog-actions"><button class="button button-light">Annuler</button><button class="button button-dark" value="apply">Appliquer les filtres</button></div></form></dialog>
  `
  bindEvents()
}

function navItem(page, glyph, label, count='') {
  return `<button class="nav-item ${state.page === page ? 'active' : ''}" data-page="${page}"><span class="nav-icon">${icon(glyph)}</span><span>${label}</span>${count ? `<small class="nav-count">${count}</small>` : ''}</button>`
}

function jobsPage(filtered) {
  return `
    <section class="welcome"><div><span class="eyebrow">VOTRE ESPACE OPPORTUNITÉS</span><h1>Bonjour, bienvenue sur MIZAN.</h1><p>Les bonnes opportunités commencent par une recherche qui vous ressemble.</p></div><div class="welcome-note"><span class="live-dot"></span> Votre espace est prêt</div></section>
    <section class="stats">
      <article class="stat-card"><div><span>Offres dans votre secteur</span><strong>248</strong><small>À titre indicatif</small></div><span class="stat-icon">⌖</span></article>
      <article class="stat-card"><div><span>Offres correspondant à vos filtres</span><strong>36</strong><small>Selon vos préférences</small></div><span class="stat-icon">✓</span></article>
      <article class="stat-card"><div><span>Offres sauvegardées</span><strong>${state.saved.size}</strong><small>Votre sélection</small></div><span class="stat-icon">♡</span></article>
    </section>
    <div class="dashboard-grid">
      <section class="panel jobs-panel">
        <div class="panel-heading"><div><h2>Les opportunités autour de vous</h2><p>Une sélection d'offres à explorer.</p></div><button class="text-link" data-action="map">Explorer la carte ↗</button></div>
        <div class="search-row"><label class="search-field"><span>⌕</span><input id="job-search" value="${escapeHtml(state.query)}" placeholder="Métier, entreprise ou mot-clé..." /></label><button class="button button-outline" data-action="filters">☷ <span>Filtres</span></button></div>
        <div class="filter-chips">
          ${chip('all','Toutes les offres')}${chip('remote','Télétravail')}${chip('dress','Tenue renseignée')}${chip('entry','Débutant accepté')}
        </div>
        <div class="job-list">
          ${filtered.length ? filtered.map(jobCard).join('') : '<div class="empty-state"><span>⌕</span><strong>Aucune offre trouvée</strong><p>Essayez un autre mot-clé ou retirez un filtre.</p></div>'}
        </div>
        <div class="data-note"><span class="note-dot"></span> Annonces de démonstration — aucune offre réelle n'est publiée pour le moment.</div>
      </section>
      <aside class="right-column">
        <section class="panel map-panel"><div class="panel-heading"><div><h2>Votre radar local</h2><p>Exemple de zone · Bobigny et alentours</p></div><button class="text-link" data-action="map">↗</button></div><div class="map-art"><div class="map-label">⌖ &nbsp; Rayon de recherche · 20 km</div><div class="map-road road-a"></div><div class="map-road road-b"></div><div class="map-road road-c"></div><div class="map-block b1"></div><div class="map-block b2"></div><div class="map-block b3"></div><div class="map-pin pin-a">8</div><div class="map-pin pin-b">4</div><div class="map-pin pin-c">6</div><div class="map-pin pin-d">3</div></div><div class="map-footer"><span>Carte illustrative</span><button class="text-link" data-action="map">Voir les opportunités ↗</button></div></section>
        <section class="panel business-card"><span class="eyebrow">PENSEZ PLUS GRAND</span><h2>Et si votre prochaine opportunité était votre propre projet ?</h2><p>Explorez des idées d'activité, les besoins autour de vous et les premières étapes pour entreprendre.</p><div class="business-art"><span>BUSINESS RADAR</span><strong>Repérez les opportunités près de chez vous.</strong><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div></div><button class="button button-dark full-width" data-page="business">Explorer le Business Radar <span>↗</span></button></section>
        <section class="panel quick-panel"><h2>Accès rapide</h2><button class="quick-link" data-page="cv"><span>▤</span>Créer un CV adapté à une offre <b>↗</b></button><button class="quick-link" data-page="profile"><span>♧</span>Compléter mon profil <b>↗</b></button><button class="quick-link" data-action="alert"><span>⌁</span>Créer une alerte emploi <b>↗</b></button></section>
      </aside>
    </div>
    <section class="bottom-banner"><div><span class="banner-icon">✳</span><div><strong>Un CV qui parle vraiment de vous.</strong><p>Préparez une candidature claire, personnalisée et fidèle à votre parcours.</p></div></div><button class="button button-light" data-page="cv">Découvrir CV Studio ↗</button></section>
  `
}

function chip(value, label) { return `<button class="chip ${state.filter === value ? 'selected' : ''}" data-filter="${value}">${label}</button>` }
function jobCard(o) {
  const saved = state.saved.has(o.id)
  return `<article class="job-card"><div class="company-logo ${o.color}">${o.initials}</div><div class="job-main"><h3>${o.title}</h3><div class="job-meta"><span>${o.company}</span><i>·</i><span>${o.city}</span><i>·</i><span>${o.contract}</span></div><div class="job-tags">${o.tags.map((t,i)=>`<span class="tag ${t.includes('Télétravail') || t.includes('publiée') ? 'tag-green' : ''}">${t}</span>`).join('')}</div></div><div class="job-side"><strong>${o.salary}</strong><small>${o.posted}</small><button class="save-button ${saved ? 'is-saved' : ''}" data-save="${o.id}" aria-label="${saved ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${saved ? '♥' : '♡'}</button></div></article>`
}

function otherPage(page) {
  const data = {
    saved: ['Vos offres sauvegardées','Retrouvez ici les annonces que vous souhaitez consulter plus tard.','Les offres que vous ajoutez à vos favoris apparaîtront ici.'],
    cv: ['CV Studio','Un espace pour préparer des candidatures qui vous ressemblent.','La création et la personnalisation de CV seront développées dans la prochaine étape.'],
    business: ['Business Radar','Repérez des besoins, explorez des idées et préparez votre prochain projet.','Le radar d’opportunités entrepreneuriales arrive dans une prochaine version.'],
    profile: ['Votre profil','Centralisez vos informations et vos préférences de recherche.','La création de compte et le profil candidat seront activés prochainement.']
  }[page]
  const savedOffers = offers.filter(o=>state.saved.has(o.id))
  return `<section class="welcome"><div><span class="eyebrow">MIZAN · ESPACE PERSONNEL</span><h1>${data[0]}</h1><p>${data[1]}</p></div></section><section class="panel placeholder-panel">${page==='saved' && savedOffers.length ? savedOffers.map(jobCard).join('') : `<div class="placeholder-icon">${page==='business'?'↗':page==='cv'?'▤':page==='profile'?'◉':'♡'}</div><h2>${page==='saved'?'Votre sélection est encore vide':data[0]}</h2><p>${data[2]}</p>`}${page==='saved'?'<button class="button button-dark" data-page="jobs">Explorer les offres</button>':''}</section>`
}

function escapeHtml(value) { return value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) }
let toastTimer
function toast(message) {
  const el = document.querySelector('#toast')
  if (!el) return
  el.textContent = message
  el.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(()=>el.classList.remove('visible'),2600)
}

function bindEvents() {
  document.querySelectorAll('[data-page]').forEach(el => el.addEventListener('click', () => { state.page = el.dataset.page; render() }))
  document.querySelectorAll('[data-filter]').forEach(el => el.addEventListener('click', () => { state.filter = el.dataset.filter; render() }))
  document.querySelectorAll('[data-save]').forEach(el => el.addEventListener('click', () => { const id=Number(el.dataset.save); state.saved.has(id)?state.saved.delete(id):state.saved.add(id); render(); toast(state.saved.has(id)?'Offre ajoutée à vos favoris.':'Offre retirée de vos favoris.') }))
  document.querySelectorAll('[data-action]').forEach(el => el.addEventListener('click', () => {
    const action=el.dataset.action
    if(action==='filters') document.querySelector('#filters-dialog').showModal()
    else if(action==='premium') toast('Les abonnements MIZAN seront proposés au lancement.')
    else if(action==='notifications') toast('Vous n’avez pas encore de notification.')
    else if(action==='alert') toast('Les alertes emploi seront disponibles avec votre compte.')
    else if(action==='map') toast('La carte interactive sera connectée aux offres réelles dans une prochaine version.')
  }))
  const search=document.querySelector('#job-search')
  if(search) search.addEventListener('input',e=>{const pos=e.target.selectionStart;state.query=e.target.value;const cursor=pos;render();const next=document.querySelector('#job-search');next.focus();next.setSelectionRange(cursor,cursor)})
  const dialog=document.querySelector('#filters-dialog')
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
  dialog.addEventListener('close',()=>{if(dialog.returnValue==='apply')toast('Préférences enregistrées pour cette démonstration.')})
}

render()
