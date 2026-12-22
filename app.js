/**
 * Natal em Canção — Motor do Quiz & Oferta
 * Arquitetura limpa em JS puro (sem dependências, funciona offline e em produção).
 *
 * DX: Ajuste preço, endpoint de checkout, dados legais e analytics em site-config.js.
 */

const DEFAULT_CONFIG = {
  anterior: 9719,
  preco: 2990,
  endpoint: '',
  checkoutUrl: '',
  previa: { ativa: true, endpoint: '/api/previa' },
  duracao: 165,
  idioma: 'pt-BR',
  autoAdvanceMs: 320,
  storageKey: 'natal_em_cancao_state_v2',
  legal: {
    empresa: 'CONTABILIZARR LTDA',
    nomeFantasia: 'CONTABILIZARR',
    cnpj: '17.348.648/0001-56',
    email: 'contato@natalemcancao.com.br',
    whatsapp: '',
    endereco: 'Avenida Brigadeiro Eduardo Gomes, 1711 1, São Francisco, Boa Vista / RR, CEP 69305-005',
    prazoEntrega: 'Entrega digital por WhatsApp e e-mail conforme prazo exibido no checkout.',
    urlPrivacidade: 'privacidade.html',
    urlTermos: 'termos.html'
  },
  onEvent(eventName, detail) {
    if (typeof window.natalTrack === 'function') {
      try {
        window.natalTrack(eventName, detail);
      } catch {
        // Ignora falhas de scripts externos de analytics
      }
    }
  }
};

const CONFIG = {
  ...DEFAULT_CONFIG,
  ...(window.SITE_CONFIG || {}),
  legal: { ...DEFAULT_CONFIG.legal, ...((window.SITE_CONFIG && window.SITE_CONFIG.legal) || {}) }
};

// A prévia fica entre a revisão (9) e a oferta (10). O número quebrado mantém os
// rascunhos salvos, os estilos por data-step e os eventos de métricas já em uso.
const PREVIA = 9.5;

const previaLigada = () =>
  Boolean(CONFIG.previa && CONFIG.previa.ativa) && location.protocol !== 'file:';

const hasCheckout = () => Boolean(CONFIG.checkoutUrl || CONFIG.endpoint);

/* ==========================================================================
   Definição declarativa das 8 etapas do quiz
   ========================================================================== */

const STEPS = [
  null, // 0 = Hero (abertura fora da contagem)
  {
    id: 1,
    key: 'natal',
    label: 'Natal',
    type: 'single',
    autoAdvance: true,
    eta: '~2 min',
    title: 'Como vocês vivem o Natal?',
    subtitle: 'Assim a letra fala do Natal do jeitinho da sua casa.',
    gridClass: 'grid-natal',
    options: [
      { value: 'Somos católicos', sub: 'Menino Jesus, presépio e Missa do Galo', art: 3 },
      { value: 'Somos evangélicos', sub: 'Nascimento de Jesus e culto de Natal', art: 2 },
      { value: 'Natal em família', sub: 'Uma letra cheia de carinho, sem tema religioso', art: 4 }
    ]
  },
  {
    id: 2,
    key: 'nomes',
    label: 'De',
    type: 'names',
    eta: '~1 min 45 s',
    title: 'Quem vai dar esse presente?',
    subtitle: 'Seu nome vai na dedicatória e o da família vai no título.'
  },
  {
    id: 3,
    key: 'familia',
    label: 'Família',
    type: 'multi',
    eta: '~1 min 30 s',
    title: 'Como é a sua família?',
    subtitle: 'Marque uma ou mais opções.',
    gridClass: 'grid-traits',
    options: [
      'Unida', 'Barulhenta', 'Grande', 'Pequena',
      'Animada', 'Brincalhona', 'Acolhedora', 'Com crianças',
      'Gente longe', 'Come junto', 'Canta e dança', 'Briga e se ama',
      'De muita fé', 'Trabalhadora'
    ].map(value => ({ value }))
  },
  {
    id: 4,
    key: 'tradicoes',
    label: 'Tradições',
    type: 'multi',
    eta: '~1 min 15 s',
    title: 'Como é o Natal de vocês?',
    subtitle: 'Marque tudo que acontece aí na sua casa.',
    gridClass: 'grid-traditions',
    options: [
      { value: 'Ceia à meia-noite', art: 0, scene: 'na ceia da meia-noite' },
      { value: 'Montar a árvore', art: 1, scene: 'enquanto vocês montam a árvore' },
      { value: 'Oração antes da ceia', art: 2, scene: 'depois da oração da ceia' },
      { value: 'Montar o presépio', art: 3, scene: 'perto do presépio' },
      { value: 'Troca de presentes', art: 4, scene: 'na troca de presentes' },
      { value: 'Amigo secreto', art: 5, scene: 'no amigo secreto' }
    ]
  },
  {
    id: 5,
    key: 'emocao',
    label: 'Emoção',
    type: 'multi',
    eta: '~1 min',
    title: 'O que você quer que a família sinta?',
    subtitle: 'Pode marcar mais de uma emoção.',
    gridClass: 'grid-emotions',
    options: [
      { value: 'Alegria, de cantar junto', heading: 'Alegria', sub: 'de cantar junto na sala', tone: 'alegre', icon: 'spark' },
      { value: 'Emoção, de arrepiar', heading: 'Emoção', sub: 'de arrepiar e marejar os olhos', tone: 'emocionante', icon: 'heart' },
      { value: 'Carinho, como uma canção de ninar', heading: 'Carinho', sub: 'suave como canção de ninar', tone: 'suave', icon: 'warmth' },
      { value: 'Fé e gratidão a Deus', heading: 'Fé e gratidão', sub: 'para agradecer a Deus pelo ano', tone: 'de gratidão', icon: 'star' }
    ]
  },
  {
    id: 6,
    key: 'ritmo',
    label: 'Ritmo',
    type: 'audio',
    eta: '~45 s',
    title: 'Qual ritmo mais toca aí em casa?',
    subtitle: 'Ouça os exemplos de 15 s e escolha o seu ritmo.',
    gridClass: 'grid-audio',
    options: [
      { value: 'Canção católica', sub: 'Violão e coral acolhedor', sample: 0 },
      { value: 'Louvor gospel', sub: 'Piano e refrão emocionante', sample: 1 },
      { value: 'Hino tradicional', sub: 'Clássico de igreja', sample: 2 },
      { value: 'Romântica das antigas', sub: 'Seresta e saudade boa', sample: 3 },
      { value: 'Sertanejo raiz', sub: 'Viola caipira calorosa', sample: 4 },
      { value: 'Natal clássico', sub: 'Sinos e clima de filme', sample: 5 }
    ]
  },
  {
    id: 7,
    key: 'voz',
    label: 'Voz',
    type: 'single',
    autoAdvance: true,
    eta: '~30 s',
    title: 'Quem vai cantar a música?',
    subtitle: 'Pense na primeira frase tocando na sala. Que voz combina mais?',
    gridClass: 'grid-voices',
    options: [
      { value: 'Voz feminina', sub: 'Doce, suave e marcante', emblem: 'female' },
      { value: 'Voz masculina', sub: 'Grave, calorosa e envolvente', emblem: 'male' }
    ]
  },
  {
    id: 8,
    key: 'lembranca',
    label: 'Lembrança',
    type: 'memory',
    eta: 'Último passo',
    title: 'Que lembrança você quer guardar na música?',
    subtitle: 'Conte uma história ou um desejo pro ano que vem. Nem precisa rimar.',
    starters: [
      { label: '+ Receita da ceia', text: 'Todo Natal tem aquela comida especial feita com carinho pela família.' },
      { label: '+ Quem está longe', text: 'Mesmo com gente morando longe, a saudade só aumenta o amor.' },
      { label: '+ Gratidão pelo ano', text: 'Foi um ano de muita luta, mas seguimos juntos e agradecidos.' },
      { label: '+ Recado pra família', text: 'Quero que vocês saibam que são o maior presente da minha vida.' }
    ]
  }
];

/* ==========================================================================
   Estado da aplicação & utilitários
   ========================================================================== */

const $ = (selector, root = document) => root.querySelector(selector);
const mainEl = $('#app');
const sampleAudio = $('#sample');
const toastEl = $('#toast');

const createEmptyData = () => ({
  nome: '',
  familia: '',
  memoria: '',
  ceia: '',
  grupo: '',
  respostas: {}
});

const createEmptyPreview = () => ({
  status: 'convite', // convite | gerando | pronta | falhou
  chave: '',
  motivo: '',
  versos: [],
  semNome: false,
  url: '',
  onda: '',
  inicio: 0,
  letraEm: 0,
  estreia: false,
  ouviu: false,
  controle: null
});

const generateRequestId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
};

const state = {
  step: 0,
  furthestStep: 0,
  historyDepth: 0,
  requestId: generateRequestId(),
  direction: 'fwd',
  editing: false,
  previousSnapshot: null,
  playingBtn: null,
  playToken: 0,
  autoAdvanceTimer: null,
  toastTimer: null,
  submitting: false,
  previa: createEmptyPreview(),
  previaSalva: null,
  falhasPrevia: 0,
  estudioTimer: null,
  esperaTimer: null,
  data: createEmptyData()
};

const esc = value =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const formatCurrency = cents =>
  'R$ ' + (cents / 100).toFixed(2).replace('.', ',');

const semAcento = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos']);
// Começo de sobrenomes de duas palavras: Castelo Branco, Vilas Boas, Espírito Santo, Santa Cruz
const COMPOSTOS = new Set(['castelo', 'vila', 'vilas', 'villa', 'villas', 'espirito', 'santa', 'sao', 'corte']);
const SUFIXOS = new Set(['filho', 'filha', 'junior', 'jr', 'jr.', 'neto', 'neta', 'sobrinho']);
const PRENOMES = new Set((
  'ana maria jose joao antonio francisco carlos paulo pedro lucas luiz luis marcos gabriel rafael daniel marcelo ' +
  'bruno eduardo felipe rodrigo victor vitor mateus matheus gustavo guilherme leonardo diego fernando ricardo ' +
  'roberto sergio andre fabio juliana marcia adriana fernanda patricia aline sandra camila amanda bruna jessica ' +
  'leticia julia luciana vanessa mariana gabriela vera vitoria larissa claudia beatriz rita sonia renata eliane'
).split(' '));

/**
 * Sobrenome que a música canta. Se a pessoa escrever o nome completo,
 * fica só o último sobrenome: "Victor Marques Freire" vira "Freire".
 * Dois sobrenomes escritos sozinhos ("Marques Freire") são mantidos.
 */
const cleanSurname = raw => {
  const original = String(raw || '').trim().replace(/\s+/g, ' ');
  let texto = original.replace(/^(?:a\s+)?fam[ií]lia\s+/i, '').replace(/^os\s+/i, '').replace(/\s*[&+/]\s*/g, ' e ').trim();
  if (!texto) return original;

  // "FREIRE" ou "freire" viram "Freire"
  if (texto === texto.toUpperCase() || texto === texto.toLowerCase()) {
    texto = texto.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, antes, letra) => antes + letra.toUpperCase())
      .replace(/(^|\s)(De|Da|Do|Das|Dos|E)(?=\s)/g, m => m.toLowerCase());
  }

  // Agrupa as palavras: "dos Santos", "Castelo Branco" e "Souza e Silva" contam como um sobrenome só
  const partes = [];
  let inicio = '';
  let juntar = false;
  for (const palavra of texto.split(' ')) {
    const chave = semAcento(palavra);
    if (chave === 'e' && partes.length && !inicio) {
      juntar = true;
    } else if (PARTICULAS.has(chave) || COMPOSTOS.has(chave)) {
      inicio += `${palavra} `;
    } else {
      if (juntar) partes.push(`${partes.pop()} e ${inicio}${palavra}`);
      else partes.push(inicio + palavra);
      inicio = '';
      juntar = false;
    }
  }
  // Sobrou "Vila" ou "Castelo" sozinho no fim; partícula solta é descartada
  const resto = inicio.trim();
  if (resto && !PARTICULAS.has(semAcento(resto))) partes.push(resto);
  if (partes.length < 2) return partes[0] || texto;

  const primeiroNome = semAcento(getFirstName(state.data.nome));
  const ehPrenome = parte => {
    const chave = semAcento(parte.split(' ')[0]);
    return chave === primeiroNome || PRENOMES.has(chave);
  };

  if (SUFIXOS.has(semAcento(partes[partes.length - 1])) && !(partes.length === 2 && ehPrenome(partes[0]))) partes.pop();

  const nomeCompleto = partes.length > 2 || (partes.length === 2 && ehPrenome(partes[0]));
  // "Maria da Silva" vira "Família Silva", como se fala
  return nomeCompleto ? partes[partes.length - 1].replace(/^(?:d[aeo]s?)\s+/i, '') : partes.join(' ');
};

const getFirstName = raw =>
  String(raw || '').trim().split(/\s+/)[0] || 'Você';

const getSelected = stepNum => {
  const stepDef = STEPS[stepNum];
  return stepDef ? state.data.respostas[stepDef.key] || [] : [];
};

const hasProgress = () =>
  Boolean(
    state.data.nome.trim() ||
    state.data.familia.trim() ||
    Object.values(state.data.respostas).some(arr => Array.isArray(arr) && arr.length > 0)
  );

/* ==========================================================================
   Ícones SVG inline (leves, nítidos e sem requisições externas)
   ========================================================================== */

const ICONS = {
  download: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg>',
  lock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.5 5.25a1 1 0 0 1 1.52-.85l10.2 6.75a1 1 0 0 1 0 1.7L9.02 19.6a1 1 0 0 1-1.52-.85V5.25Z"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.4" height="14" rx="1.5"/><rect x="13.6" y="5" width="4.4" height="14" rx="1.5"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  clock: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 4 5.5v6c0 5 3.6 8.6 8 10.5 4.4-1.9 8-5.5 8-10.5v-6L12 2Z"/><path d="m9 12 2.2 2.2L15.5 10"/></svg>',
  mail: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>',
  pix: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>',
  gift: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><rect x="2" y="7" width="20" height="5" rx="1"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7Z"/><path d="M12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7Z"/></svg>',
  spark: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v3m0 12v3M3 12h3m12 0h3m-3.6-6.4-2.1 2.1m-6.6 6.6-2.1 2.1m0-10.8 2.1 2.1m6.6 6.6 2.1 2.1"/><circle cx="12" cy="12" r="3"/></svg>',
  heart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.4 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .8-4.5 2.5C10.5 3.8 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7 7-7Z"/></svg>',
  warmth: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  star: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2Z"/></svg>',
  female: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3m-4 0h8"/></svg>',
  male: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>'
};

const artSprite = index =>
  `<i class="art" aria-hidden="true" style="background-position:${(index % 3) * 50}% ${index < 3 ? 0 : 100}%"></i>`;

const ctaButton = (label, { disabled = false, loading = false } = {}) =>
  `<button class="cta" type="submit"${disabled ? ' disabled' : ''}>${
    loading ? '<span class="btn-spinner" aria-hidden="true"></span>' : ''
  }<span>${label}</span>${loading ? '' : '<span class="cta-arrow" aria-hidden="true">→</span>'}</button>`;

const backButton = () =>
  `<button type="button" class="back-btn" data-back><span aria-hidden="true">←</span> Voltar</button>`;

const eqBars = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>';

/* ==========================================================================
   Persistência local + Histórico do navegador (Voltar nativo no celular)
   ========================================================================== */

function saveState() {
  try {
    const stepToSave = state.step >= 11 ? 10 : state.step;
    state.furthestStep = Math.max(state.furthestStep, stepToSave);
    localStorage.setItem(
      CONFIG.storageKey,
      JSON.stringify({
        step: stepToSave,
        furthestStep: state.furthestStep,
        requestId: state.requestId,
        data: state.data,
        previa: state.previa.status === 'pronta'
          ? { chave: state.previa.chave, versos: state.previa.versos, semNome: state.previa.semNome, ouviu: state.previa.ouviu }
          : state.previaSalva,
        savedAt: Date.now()
      })
    );
  } catch {
    // Modo privado ou storage indisponível
  }
}

function loadState() {
  try {
    if (location.search.includes('reset=1')) {
      localStorage.removeItem(CONFIG.storageKey);
      descartarPrevia();
      return false;
    }
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.data) return false;
    // Expira rascunhos muito antigos (> 7 dias)
    if (parsed.savedAt && Date.now() - parsed.savedAt > 7 * 86400 * 1000) {
      localStorage.removeItem(CONFIG.storageKey);
      return false;
    }
    state.data = { ...createEmptyData(), ...parsed.data, respostas: { ...(parsed.data.respostas || {}) } };
    if (typeof parsed.requestId === 'string' && parsed.requestId) {
      state.requestId = parsed.requestId;
    }
    if (parsed.previa && typeof parsed.previa.chave === 'string' && Array.isArray(parsed.previa.versos)) {
      state.previaSalva = parsed.previa;
    }
    const hasNames = Boolean(state.data.nome.trim() && state.data.familia.trim());
    if (typeof parsed.furthestStep === 'number' && parsed.furthestStep >= 1 && parsed.furthestStep <= 10) {
      state.furthestStep = parsed.furthestStep <= 2 || hasNames ? parsed.furthestStep : 1;
    }
    if (typeof parsed.step === 'number' && parsed.step >= 1 && parsed.step <= 10) {
      if (parsed.step <= 2 || hasNames) {
        state.step = parsed.step;
        return true;
      }
    }
  } catch {
    // Ignora storage corrompido
  }
  return false;
}

function clearSavedState() {
  try {
    localStorage.removeItem(CONFIG.storageKey);
  } catch {
    // Ignora
  }
}

function syncHistory(step, replace = false) {
  try {
    const hash = step === 0 ? '#inicio' : step === PREVIA ? '#previa' : `#etapa-${step}`;
    if (replace) {
      history.replaceState({ step, depth: state.historyDepth }, '', hash);
    } else {
      state.historyDepth += 1;
      history.pushState({ step, depth: state.historyDepth }, '', hash);
    }
  } catch {
    // Alguns ambientes restritos bloqueiam pushState
  }
}

window.addEventListener('popstate', event => {
  const s = event.state;
  const targetStep = s && typeof s.step === 'number' ? s.step : 0;
  state.historyDepth = s && typeof s.depth === 'number' ? s.depth : 0;
  if (targetStep === state.step) return;
  if (state.editing && state.previousSnapshot) {
    state.data = state.previousSnapshot;
    state.editing = false;
    state.previousSnapshot = null;
  }
  state.direction = targetStep < state.step ? 'back' : 'fwd';
  state.step = targetStep;
  render({ skipHistory: true });
});

/* ==========================================================================
   Toast de feedback discreto
   ========================================================================== */

function showToast(message) {
  if (!toastEl) return;
  clearTimeout(state.toastTimer);
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  state.toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2600);
}

/* ==========================================================================
   Controlador de Áudio (Amostras 15s e prévia, com barra de progresso)
   ========================================================================== */

const PLAYER_BOX = '.track, .gift-card, .previa-card';

function resetPlayButton(btn) {
  if (!btn) return;
  const caption = btn.dataset.caption || 'Ouvir 15 s';
  // O play grande da prévia só tem ícones, que o CSS troca
  if (!btn.matches('.previa-play')) btn.innerHTML = `${ICONS.play}<span>${caption}</span>`;
  btn.setAttribute('aria-pressed', 'false');
  const container = btn.closest(PLAYER_BOX);
  if (container) {
    container.classList.remove('is-playing', 'is-loading');
    const bar = $('.track-progress > i', container);
    if (bar) bar.style.setProperty('--progress', '0%');
  }
}

function stopSample() {
  state.playToken += 1;
  sampleAudio.pause();
  try {
    sampleAudio.currentTime = 0;
  } catch {
    // Ignora se ainda não carregado
  }
  if (state.playingBtn) {
    resetPlayButton(state.playingBtn);
    state.playingBtn = null;
  }
}

function formatRemaining(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `0:${String(s).padStart(2, '0')}`;
}

function toggleSample(btn) {
  if (btn.matches('.previa-play')) {
    alternarPrevia(btn);
    return;
  }
  const isSame = btn === state.playingBtn;
  stopSample();
  if (isSame) return;

  const token = ++state.playToken;
  state.playingBtn = btn;

  const container = btn.closest(PLAYER_BOX);
  if (container) container.classList.add('is-playing', 'is-loading');
  btn.setAttribute('aria-pressed', 'true');
  btn.innerHTML = `${eqBars}<span>Abrindo...</span>`;

  const idx = btn.dataset.play;
  sampleAudio.src = idx === 'previa' ? state.previa.url : `media/${idx}.mp3`;
  CONFIG.onEvent(idx === 'previa' ? 'preview_play' : 'audio_play', { sample: idx, step: state.step });

  sampleAudio.play().then(() => {
    if (token !== state.playToken || state.playingBtn !== btn) return;
    if (container) container.classList.remove('is-loading');
    btn.innerHTML = `${ICONS.stop}<span>Parar</span>`;
  }).catch(() => {
    if (token === state.playToken && state.playingBtn === btn) {
      stopSample();
    }
  });
}

sampleAudio.addEventListener('timeupdate', () => {
  if (!state.playingBtn) return;
  const duration = Number.isFinite(sampleAudio.duration) && sampleAudio.duration > 0 ? sampleAudio.duration : 15;
  const pct = Math.min(100, Math.max(0, (sampleAudio.currentTime / duration) * 100));
  const container = state.playingBtn.closest(PLAYER_BOX);
  if (container) {
    const bar = $('.track-progress > i', container);
    if (bar) bar.style.setProperty('--progress', `${pct.toFixed(1)}%`);
  }
  if (state.playingBtn.matches('.previa-play')) acompanharPrevia(sampleAudio.currentTime, duration);
  const span = $('span:last-child', state.playingBtn);
  if (span && !container?.classList.contains('is-loading')) {
    span.textContent = formatRemaining(duration - sampleAudio.currentTime);
  }
});

sampleAudio.addEventListener('ended', () => {
  const eraPrevia = state.playingBtn?.matches('.previa-play');
  stopSample();
  if (eraPrevia) {
    CONFIG.onEvent('preview_end', {});
    liberarOferta();
  }
});

sampleAudio.addEventListener('play', pintarPrevia);
sampleAudio.addEventListener('pause', pintarPrevia);

sampleAudio.addEventListener('error', () => {
  stopSample();
  // Se o áudio não abrir, a pessoa não pode ficar presa sem o botão
  liberarOferta();
  const errEl = $('#error');
  if (errEl) {
    errEl.textContent = 'O áudio não abriu. Toque no botão para tentar de novo.';
  } else {
    showToast('Não foi possível abrir o áudio.');
  }
});

// Pausa educadamente quando o usuário troca de aba ou bloqueia o celular
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !state.playingBtn) return;
  if (state.playingBtn.matches('.previa-play')) sampleAudio.pause();
  else stopSample();
});

/* ==========================================================================
   Prévia personalizada de 30 segundos
   O servidor (functions/api/previa.js) manda primeiro a letra e depois o áudio.
   O áudio vive só na memória e no cache do aparelho: não há link de arquivo.
   ========================================================================== */

/** O botão da oferta aparece quando a música chega a este ponto (0.77 = cerca de 7 s antes do fim) */
const LIBERA_OFERTA_EM = 0.77;
/** Sem tocar a música, o botão aparece depois deste tempo */
const ESPERA_SEM_OUVIR = 40000;

const CACHE_PREVIA = 'natal-previa';
const CHAVE_CACHE_PREVIA = '/previa-local';

const FRASES_INSTRUMENTO = {
  'Canção católica': 'Afinando o violão e chamando o coral...',
  'Louvor gospel': 'Abrindo o piano e as cordas...',
  'Hino tradicional': 'Enchendo os tubos do órgão...',
  'Romântica das antigas': 'Afinando o violão da seresta...',
  'Sertanejo raiz': 'Afinando a viola caipira...',
  'Natal clássico': 'Reunindo as cordas e os sinos...'
};

const previaPronta = () =>
  state.previa.status === 'pronta' && state.previa.chave === chaveDaPrevia();

function chaveDaPrevia() {
  return JSON.stringify([
    cleanSurname(state.data.familia),
    state.data.memoria.trim(),
    STEPS.slice(1).map(s => state.data.respostas[s.key] || [])
  ]);
}

function base64ParaBytes(texto) {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Lê o fluxo do servidor: eventos nossos ({versos}) e pedaços de áudio da OpenRouter. */
async function lerFluxoDaPrevia(corpo, aoReceberVersos) {
  const leitor = corpo.getReader();
  const decodificador = new TextDecoder();
  const pedacos = [];
  let total = 0;
  let resto = '';

  const tratarLinha = linha => {
    if (!linha.startsWith('data:')) return;
    const texto = linha.slice(5).trim();
    if (!texto || texto === '[DONE]') return;
    const dados = JSON.parse(texto);
    if (dados.erro || dados.error) throw new Error(dados.erro || 'falhou');
    if (dados.versos) aoReceberVersos(dados.versos, Boolean(dados.semNome));
    const audio = dados.choices?.[0]?.delta?.audio?.data;
    if (audio) {
      // Cada pedaço é um base64 completo: decodifica um por um
      const bytes = base64ParaBytes(audio);
      pedacos.push(bytes);
      total += bytes.length;
    }
  };

  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    const linhas = (resto + decodificador.decode(value, { stream: true })).split('\n');
    resto = linhas.pop();
    linhas.forEach(tratarLinha);
  }
  tratarLinha(resto);

  if (total < 40000) throw new Error('falhou');
  const inicio = String.fromCharCode(...pedacos[0].slice(0, 4));
  return new Blob(pedacos, { type: inicio === 'RIFF' ? 'audio/wav' : 'audio/mpeg' });
}

/** Desenha a onda sonora real da música, como máscara para a barra de progresso. */
async function desenharOnda(blob) {
  const BARRAS = 44;
  let alturas = Array.from({ length: BARRAS }, (_, i) => 0.45 + 0.35 * Math.abs(Math.sin(i * 1.7)));
  try {
    const Contexto = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const audio = await new Contexto(1, 44100, 44100).decodeAudioData(await blob.arrayBuffer());
    const amostras = audio.getChannelData(0);
    const fatia = Math.floor(amostras.length / BARRAS);
    const energia = alturas.map((_, i) => {
      let soma = 0;
      for (let j = i * fatia; j < (i + 1) * fatia; j += 16) soma += amostras[j] * amostras[j];
      return Math.sqrt(soma / (fatia / 16));
    });
    const maior = Math.max(...energia) || 1;
    alturas = energia.map(e => Math.max(0.12, e / maior));
  } catch {
    // Sem decodificação, fica o desenho padrão
  }
  const barras = alturas
    .map((h, i) => `<rect x="${i * 6 + 1}" y="${(20 - h * 19).toFixed(1)}" width="3.6" height="${(h * 38).toFixed(1)}" rx="1.8"/>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BARRAS * 6} 40" preserveAspectRatio="none">${barras}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

async function abrirPrevia(blob, dados) {
  const onda = await desenharOnda(blob);
  state.previa = {
    ...createEmptyPreview(),
    ...dados,
    status: 'pronta',
    url: URL.createObjectURL(blob),
    onda
  };
}

async function gerarPrevia(repetindo = false) {
  state.previa.controle?.abort();
  if (state.previa.url) URL.revokeObjectURL(state.previa.url);

  const controle = new AbortController();
  const chave = chaveDaPrevia();
  // Na repetição automática a pessoa continua vendo a mesma espera, com a letra que já apareceu
  const { inicio, versos, letraEm } = repetindo ? state.previa : { inicio: Date.now(), versos: [], letraEm: 0 };
  state.previa = { ...createEmptyPreview(), status: 'gerando', chave, controle, inicio, versos, letraEm };
  state.previaSalva = null;
  if (!repetindo) CONFIG.onEvent('preview_start', {});

  const prazo = setTimeout(() => controle.abort(), 110000);
  try {
    const resposta = await fetch(CONFIG.previa.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // O nome de quem presenteia não é necessário para a prévia, então não é enviado
      body: JSON.stringify({
        requestId: state.requestId,
        familia: cleanSurname(state.data.familia),
        memoria: state.data.memoria.trim(),
        respostas: state.data.respostas
      }),
      signal: controle.signal
    });
    if (!resposta.ok) {
      const { erro } = await resposta.json().catch(() => ({}));
      throw new Error(erro || 'falhou');
    }

    const blob = await lerFluxoDaPrevia(resposta.body, (versos, semNome) => {
      if (state.previa.controle !== controle) return;
      state.previa.versos = versos.map(String).slice(0, 8);
      state.previa.semNome = semNome;
      state.previa.letraEm ||= Date.now();
      if (state.step === PREVIA) mostrarLetraNoEstudio();
    });
    if (state.previa.controle !== controle) return;

    const { versos, semNome, inicio } = state.previa;
    await abrirPrevia(blob, { chave, versos, semNome, estreia: true, controle });
    state.falhasPrevia = 0;
    if (state.previa.controle !== controle) return;
    CONFIG.onEvent('preview_ready', { segundos: Math.round((Date.now() - inicio) / 1000) });
    guardarPreviaNoAparelho(blob);
    saveState();
    aoTerminarPrevia();
  } catch (erro) {
    if (state.previa.controle !== controle) return;
    const motivo = ['limite', 'limite_pessoa', 'desligada'].includes(erro.message) ? erro.message : 'falhou';
    // Internet que caiu no meio ou gravação que não saiu: tenta mais uma vez sem avisar
    // TypeError = a conexão caiu, como quando a pessoa troca de aplicativo no celular
    if (motivo === 'falhou' && !repetindo && (erro instanceof TypeError || Date.now() - inicio < 45000)) {
      await new Promise(r => setTimeout(r, 1500));
      if (state.previa.controle === controle) await gerarPrevia(true);
      return;
    }
    state.previa = { ...createEmptyPreview(), status: 'falhou', chave, motivo };
    state.falhasPrevia += 1;
    CONFIG.onEvent('preview_fail', { motivo });
    if (state.step === PREVIA) render({ skipHistory: true });
  } finally {
    clearTimeout(prazo);
  }
}

function aoTerminarPrevia() {
  if (state.step === PREVIA) {
    // Fecha o anel antes de revelar o player
    clearInterval(state.estudioTimer);
    const estudio = $('.estudio', mainEl);
    if (!estudio) {
      render({ skipHistory: true });
      return;
    }
    estudio.classList.add('is-pronta');
    $('.anel-avanco', estudio)?.style.setProperty('stroke-dashoffset', '0');
    const fase = $('#estudioFase', estudio);
    if (fase) fase.textContent = 'Ficou pronta!';
    setTimeout(() => {
      if (state.step === PREVIA && $('.estudio', mainEl)) render({ skipHistory: true });
    }, 1100);
    return;
  }
  if (state.step === 10) {
    // Já está na oferta: troca só o player, sem mexer na rolagem
    const barra = $('.listen-bar', mainEl);
    if (barra && !state.playingBtn) barra.outerHTML = renderListenBar({});
  }
  if (state.step >= 9 && state.step <= 10) showToast('Sua prévia ficou pronta!');
}

async function guardarPreviaNoAparelho(blob) {
  try {
    const cache = await caches.open(CACHE_PREVIA);
    await cache.put(CHAVE_CACHE_PREVIA, new Response(blob));
  } catch {
    // Sem cache (modo privado): a prévia vale até recarregar a página
  }
}

async function recuperarPrevia() {
  const salva = state.previaSalva;
  if (!salva || salva.chave !== chaveDaPrevia()) return;
  try {
    const cache = await caches.open(CACHE_PREVIA);
    const guardada = await cache.match(CHAVE_CACHE_PREVIA);
    if (!guardada) return;
    await abrirPrevia(await guardada.blob(), { chave: salva.chave, versos: salva.versos, semNome: Boolean(salva.semNome), ouviu: Boolean(salva.ouviu) });
  } catch {
    // Segue para o convite de gerar de novo
  }
}

function descartarPrevia() {
  state.previa.controle?.abort();
  if (state.previa.url) URL.revokeObjectURL(state.previa.url);
  state.previa = createEmptyPreview();
  state.previaSalva = null;
  if (window.caches) caches.delete(CACHE_PREVIA).catch(() => {});
}

/** Play e pausa da prévia: continua de onde parou, sem voltar ao começo. */
function alternarPrevia(btn) {
  if (state.playingBtn !== btn) {
    stopSample();
    state.playingBtn = btn;
    sampleAudio.src = state.previa.url;
    CONFIG.onEvent('preview_play', { step: state.step });
  } else if (!sampleAudio.paused) {
    sampleAudio.pause();
    return;
  }
  const token = state.playToken;
  sampleAudio.play().catch(erro => {
    // Pausar logo depois do play também cai aqui, e não é falha
    if (erro.name === 'AbortError') return;
    if (token === state.playToken && state.playingBtn === btn) stopSample();
  });
}

/** Ajusta a tela ao tocar e pausar: luz da página, ícone e espera do botão. */
function pintarPrevia() {
  const btn = $('.previa-play', mainEl);
  const tocando = Boolean(btn) && state.playingBtn === btn && !sampleAudio.paused;
  document.body.classList.toggle('luz-baixa', tocando);
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(tocando));
  btn.setAttribute('aria-label', tocando ? 'Pausar a música' : 'Ouvir a música da sua família');
  const cartao = btn.closest('.previa-card');
  cartao.classList.toggle('is-playing', tocando);
  if (tocando) cartao.classList.add('is-iniciada');
  if (!state.playingBtn) acompanharPrevia(0, 30);
  agendarLiberacao(tocando);
}

/** Acende a letra junto com a música e libera a oferta quase no fim. */
function acompanharPrevia(tempo, duracao) {
  const cartao = $('.previa-card', mainEl);
  if (!cartao) return;
  const relogio = $('.previa-agora', cartao);
  if (relogio) relogio.textContent = `0:${String(Math.min(30, Math.floor(tempo))).padStart(2, '0')}`;
  const versos = [...cartao.querySelectorAll('.versos p')];
  const atual = Math.floor((tempo / duracao) * versos.length);
  versos.forEach((verso, i) => {
    verso.classList.toggle('is-cantada', i < atual);
    verso.classList.toggle('is-agora', i === atual && Boolean(state.playingBtn));
  });
  if (tempo / duracao >= LIBERA_OFERTA_EM) liberarOferta();
}

/** Quem não consegue ou não quer ouvir também precisa de um caminho até a oferta. */
function agendarLiberacao(tocando = false) {
  clearTimeout(state.esperaTimer);
  if (!tocando && !state.previa.ouviu) state.esperaTimer = setTimeout(liberarOferta, ESPERA_SEM_OUVIR);
}

function liberarOferta() {
  const cartao = $('.previa-card', mainEl);
  if (!cartao || state.previa.ouviu) return;
  clearTimeout(state.esperaTimer);
  state.previa.ouviu = true;
  saveState();
  CONFIG.onEvent('preview_unlock', {});
  cartao.classList.add('is-ouvida');
  const oferta = $('.previa-oferta', cartao);
  oferta.inert = false;
  setTimeout(() => oferta.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 650);
}

/* ---------- Telas da prévia ---------- */

function renderListenBar({ ritmo, voz, tom, sample }) {
  const pronta = previaPronta();
  const titulo = pronta ? 'A prévia da sua família' : ritmo;
  const detalhe = pronta ? '30 segundos da sua música' : `${voz} · ${tom}`;
  const legenda = pronta ? 'Ouvir prévia' : 'Ouvir exemplo';
  return `
    <div class="listen-bar">
      <div class="listen-info">
        <b>${esc(titulo)}</b>
        <span>${esc(detalhe)}</span>
      </div>
      <button
        type="button"
        class="play-btn"
        data-play="${pronta ? 'previa' : sample}"
        data-caption="${legenda}"
        aria-label="${pronta ? 'Ouvir ou parar a prévia da sua música' : `Ouvir ou parar exemplo de ${esc(ritmo)} de 15 segundos`}"
        aria-pressed="false">
        ${ICONS.play}<span>${legenda}</span>
      </button>
      <span class="track-progress" aria-hidden="true"><i></i></span>
    </div>
  `;
}

function renderPrevia() {
  const { status } = state.previa;
  if (status === 'gerando') return renderEstudio();
  if (previaPronta()) return renderPlayerDaPrevia();
  if (status === 'falhou') return renderPreviaIndisponivel();
  return renderConviteDaPrevia();
}

const navDaPrevia = () => `<div class="nav">${backButton()}</div>`;

function renderEstudio() {
  const familia = esc(cleanSurname(state.data.familia));
  const ingredientes = [
    ...getSelected(4).slice(0, 2),
    ...getSelected(3).slice(0, 2),
    getSelected(6)[0],
    getSelected(7)[0],
    state.data.memoria.trim() ? 'A sua lembrança' : ''
  ].filter(Boolean);

  return `
    ${navDaPrevia()}
    <section class="estudio">
      <div class="estudio-palco" aria-hidden="true">
        <svg class="estudio-anel" viewBox="0 0 200 200">
          <circle class="anel-trilho" cx="100" cy="100" r="95"/>
          <circle class="anel-avanco" cx="100" cy="100" r="95" pathLength="100"/>
        </svg>
        <div class="estudio-disco"><img src="media/familia-sm.webp" width="120" height="120" alt=""></div>
        <svg class="estudio-braco" viewBox="0 0 60 110"><circle cx="46" cy="12" r="9"/><path d="M46 12v46L20 92"/><path class="agulha" d="m25 84-11 15"/></svg>
        <i class="nota">♪</i><i class="nota">♫</i><i class="nota">♪</i><i class="nota">♫</i>
      </div>

      <h1>A Família ${familia} está virando música</h1>
      <p class="estudio-fase" id="estudioFase" role="status">Lendo o que você contou...</p>

      <div class="folha" id="estudioFolha">
        <span class="folha-titulo">O que vai entrar na letra</span>
        <div class="ingredientes">
          ${ingredientes.map((item, i) => `<span style="--i:${i}">${esc(item)}</span>`).join('')}
        </div>
      </div>

      <button type="button" class="estudio-pular" data-pular-previa hidden>Continuar enquanto grava</button>
    </section>
  `;
}

const linhasDaLetra = versos =>
  versos.map((verso, i) => `<p style="--i:${i}">${esc(verso)}</p>`).join('');

function mostrarLetraNoEstudio() {
  const folha = $('#estudioFolha', mainEl);
  if (!folha || !state.previa.versos.length) return;
  folha.classList.add('is-letra');
  folha.innerHTML = `
    <span class="folha-titulo">O refrão de vocês, saindo do papel</span>
    <div class="versos">${linhasDaLetra(state.previa.versos)}</div>
  `;
}

/** Anima o tempo de espera. O anel nunca chega ao fim antes de a música chegar. */
function iniciarEstudio() {
  if (state.previa.status !== 'gerando') return;
  if (state.previa.letraEm) mostrarLetraNoEstudio();

  const ritmo = getSelected(6)[0];
  const voz = getSelected(7)[0] === 'Voz masculina' ? 'O cantor' : 'A cantora';
  const familia = cleanSurname(state.data.familia);
  const falas = [
    [0, 'A letra ficou pronta!'],
    [3, FRASES_INSTRUMENTO[ritmo] || 'Afinando os instrumentos...'],
    [9, `${voz} está gravando "Família ${familia}"...`],
    [18, 'Juntando a voz e os instrumentos...'],
    [27, 'Últimos acordes, já vai tocar...'],
    [45, 'Está levando um pouco mais que o normal, mas continua gravando.']
  ];

  const passo = () => {
    const { inicio, letraEm } = state.previa;
    const desdeInicio = (Date.now() - inicio) / 1000;
    const desdeLetra = letraEm ? (Date.now() - letraEm) / 1000 : -1;

    const avanco = letraEm
      ? 24 + 72 * (1 - Math.exp(-desdeLetra / 14))
      : 22 * (1 - Math.exp(-desdeInicio / 4));
    $('.anel-avanco', mainEl)?.style.setProperty('stroke-dashoffset', String(100 - avanco));

    const fase = $('#estudioFase', mainEl);
    let fala = desdeInicio < 3 ? 'Lendo o que você contou...' : 'Escrevendo o refrão da família...';
    if (letraEm) fala = falas.filter(([t]) => desdeLetra >= t).pop()[1];
    if (fase && fase.textContent !== fala) fase.textContent = fala;

    const pular = $('.estudio-pular', mainEl);
    if (pular && desdeInicio > 50) pular.hidden = false;
  };
  passo();
  state.estudioTimer = setInterval(passo, 500);
}

function renderPlayerDaPrevia() {
  const { versos, semNome, onda, ouviu, estreia } = state.previa;
  state.previa.estreia = false;

  return `
    ${navDaPrevia()}
    <section class="previa-card${estreia ? ' is-estreia' : ''}${ouviu ? ' is-ouvida' : ''}">
      <div class="previa-cena" aria-hidden="true">
        <picture>
          <source type="image/avif" srcset="media/familia-640.avif 640w, media/familia.avif 900w" sizes="(max-width: 700px) 93vw, 660px">
          <img src="media/familia-640.webp" width="640" height="640" alt="">
        </picture>
        <i class="nota">♪</i><i class="nota">♫</i><i class="nota">♪</i><i class="nota">♫</i>
      </div>

      <button type="button" class="previa-play" data-play="previa" aria-label="Ouvir a música da sua família" aria-pressed="false">
        ${ICONS.play}${ICONS.pausa}
      </button>
      ${estreia ? `<div class="faiscas" aria-hidden="true">${'<i></i>'.repeat(14)}</div>` : ''}

      <div class="previa-corpo">
        <p class="previa-de">De ${esc(state.data.nome)}, com carinho</p>
        <h1>O Natal da Família <em>${esc(cleanSurname(state.data.familia))}</em></h1>

        <div class="versos">${linhasDaLetra(versos)}</div>

        <span class="track-progress onda" aria-hidden="true" style="--onda:${esc(onda)}"><i></i></span>
        <div class="previa-tempo" aria-hidden="true"><span class="previa-agora">0:00</span><span>0:30</span></div>
        <p class="previa-dica">Aumente o som e aperte o play</p>

        <div class="previa-oferta"${ouviu ? '' : ' inert'}>
          <div>
            <p class="previa-gancho">Quer ouvir a música inteira?</p>
            <button class="cta" type="submit">${ICONS.lock}<span>Desbloquear a música completa</span></button>
          </div>
        </div>
        <p class="previa-nota">${semNome ? 'Nesta amostra cantamos "nossa família" no lugar do sobrenome. ' : ''}Prévia criada com inteligência artificial</p>
      </div>
    </section>
    <div role="alert" aria-live="polite" class="error-msg" id="error"></div>
  `;
}

/** Só aparece quando nenhuma gravação saiu. Um recado e um botão: tentar de novo ou, se já tentou, seguir. */
function renderPreviaIndisponivel() {
  const familia = `Família <em>${esc(cleanSurname(state.data.familia))}</em>`;
  const { motivo } = state.previa;
  const podeTentar = motivo === 'falhou' && state.falhasPrevia < 2;
  const [titulo, texto] = podeTentar
    ? [`Falta só gravar a música da ${familia}`, 'A gravação foi interrompida antes do fim. Suas respostas estão guardadas.']
    : {
      limite: ['As prévias grátis de hoje acabaram', 'Suas respostas estão guardadas e você já pode ver a música completa.'],
      limite_pessoa: ['Você já usou suas prévias grátis de hoje', 'Suas respostas estão guardadas e você já pode ver a música completa.']
    }[motivo] || [`O pedido da ${familia} está guardado`, 'Não conseguimos gravar a amostra agora, mas você já pode ver a música completa.'];
  return `
    ${navDaPrevia()}
    <section class="previa-card">
      <div class="previa-cena" aria-hidden="true">
        <picture>
          <source type="image/avif" srcset="media/familia-640.avif 640w, media/familia.avif 900w" sizes="(max-width: 700px) 93vw, 660px">
          <img src="media/familia-640.webp" width="640" height="640" alt="">
        </picture>
      </div>
      <div class="previa-corpo">
        <h1>${titulo}</h1>
        <p class="previa-de" style="margin:0 0 20px;font-weight:600;line-height:1.45">${texto}</p>
        ${podeTentar
          ? '<button class="cta" type="button" data-tentar-previa><span>Gravar minha música</span></button>'
          : ctaButton('Ver a música completa')}
      </div>
    </section>
    <div role="alert" aria-live="polite" class="error-msg" id="error"></div>
  `;
}

function renderConviteDaPrevia() {
  return `
    ${navDaPrevia()}
    <div class="step-head">
      <h1>Ouça a música da Família ${esc(cleanSurname(state.data.familia))}</h1>
      <p class="step-sub">A gente grava 30 segundos com o nome de vocês. É grátis e leva menos de um minuto.</p>
    </div>
    ${ctaButton('Gravar minha prévia')}
  `;
}

/* ==========================================================================
   Renderização de cada tela
   ========================================================================== */

function renderHero() {
  const familyLabel = cleanSurname(state.data.familia);
  const showResume = hasProgress() && familyLabel;

  return `
    <section class="hero">
      <div class="hero-intro">
        <div class="eyebrow">Edição especial de Natal</div>
        <h1>O presente de Natal que vira <em>a música favorita da família</em></h1>
        <p class="hero-lead">Conte como é o Natal aí na sua casa. Transformamos suas lembranças numa canção exclusiva com o nome da família.</p>
      </div>

      <div class="hero-media">
        <figure class="hero-frame">
          <picture>
            <source
              type="image/avif"
              srcset="media/familia-480.avif 480w, media/familia-640.avif 640w, media/familia.avif 900w"
              sizes="(max-width: 860px) 280px, 468px">
            <img
              src="media/familia.webp"
              srcset="media/familia-sm.webp 480w, media/familia-640.webp 640w, media/familia.webp 900w"
              sizes="(max-width: 860px) 280px, 468px"
              width="900"
              height="900"
              decoding="async"
              fetchpriority="high"
              alt="Três gerações de uma família brasileira cantando ao som do violão junto à árvore de Natal.">
          </picture>
        </figure>
      </div>

      <div class="hero-actions">
        ${ctaButton('Quero criar minha música')}
        ${showResume ? `<button type="button" class="resume-link" data-resume>Retomar: Família ${esc(familyLabel)} →</button>` : ''}
        <div class="hero-trust">
          <span>${ICONS.clock} 2 min</span>
          <span>${ICONS.gift} Responder é grátis</span>
          <span>${ICONS.shield} Compra opcional</span>
        </div>
      </div>
    </section>
  `;
}

function renderNamesFields() {
  const nome = state.data.nome.trim() || 'Ana';
  const familia = cleanSurname(state.data.familia) || 'Silva';

  return `
    <div class="fields-stack">
      <label class="field">
        <span class="field-label">Seu nome</span>
        <input
          class="field-input"
          name="nome"
          type="text"
          autocomplete="given-name"
          autocapitalize="words"
          enterkeyhint="next"
          maxlength="48"
          placeholder="Ex. Ana"
          value="${esc(state.data.nome)}">
      </label>

      <label class="field">
        <span class="field-label">Sobrenome da família</span>
        <input
          class="field-input"
          name="familia"
          type="text"
          autocomplete="family-name"
          autocapitalize="words"
          enterkeyhint="done"
          maxlength="65"
          placeholder="Ex. Silva"
          value="${esc(state.data.familia)}">
      </label>
    </div>

    <div class="live-preview" aria-live="polite">
      <div class="mini-disc" aria-hidden="true">
        <i></i>
        <img src="media/familia-sm.webp" width="96" height="96" alt="" loading="lazy">
      </div>
      <div class="live-preview-text">
        <span class="live-preview-eyebrow">De <span id="previewFrom">${esc(nome)}</span>, com carinho</span>
        <span class="live-preview-title">O Natal da Família <em id="previewSurname">${esc(familia)}</em></span>
      </div>
    </div>
  `;
}

function renderMemoryFields(stepDef) {
  const len = state.data.memoria.length;
  return `
    <div class="memory-wrap">
      <label class="field">
        <span class="field-label">Sua lembrança ou recado (opcional)</span>
        <textarea
          class="field-textarea"
          name="memoria"
          maxlength="1200"
          rows="4"
          placeholder="Ex.: Todo Natal a vó faz rabanada e o vô esconde uma pra mim.">${esc(state.data.memoria)}</textarea>
      </label>
      <span class="char-count" id="charCount">${len} / 1200</span>
    </div>

    <div class="starter-label">Faltou ideia? Toque para começar com uma frase:</div>
    <div class="starter-chips">
      ${stepDef.starters.map((s, idx) =>
        `<button type="button" class="chip-btn" data-starter="${idx}">${s.label}</button>`
      ).join('')}
    </div>
    <div class="skip-hint">Pode deixar em branco e continuar normalmente.</div>
  `;
}

function renderChoiceGrid(stepDef) {
  const picked = getSelected(stepDef.id);
  const isSingle = stepDef.type === 'single' || stepDef.type === 'audio';

  const items = stepDef.options.map((opt, idx) => {
    const isPressed = picked.includes(opt.value);
    const artMarkup = typeof opt.art === 'number' ? artSprite(opt.art) : '';
    const iconMarkup = opt.icon ? `<span class="choice-badge-icon">${ICONS[opt.icon]}</span>` : '';
    const emblemMarkup = opt.emblem ? `<span class="voice-emblem">${ICONS[opt.emblem]}</span>` : '';
    const titleText = opt.heading || opt.value;

    const choiceBtn = `
      <button
        type="button"
        class="choice"
        data-choice="${idx}"
        aria-pressed="${isPressed}">
        <span class="choice-check" aria-hidden="true">${ICONS.check}</span>
        ${artMarkup}${iconMarkup}${emblemMarkup}
        <span class="choice-copy">
          <span class="choice-title">${esc(titleText)}</span>
          ${opt.sub ? `<span class="choice-sub">${esc(opt.sub)}</span>` : ''}
        </span>
      </button>
    `;

    if (stepDef.type === 'audio') {
      return `
        <div class="track${isPressed ? ' is-selected' : ''}">
          ${choiceBtn}
          <button
            type="button"
            class="play-btn"
            data-play="${opt.sample}"
            data-caption="Ouvir 15 s"
            aria-label="Ouvir ou parar amostra de ${esc(opt.value)}"
            aria-pressed="false">
            ${ICONS.play}<span>Ouvir 15 s</span>
          </button>
          <span class="track-progress" aria-hidden="true"><i></i></span>
        </div>
      `;
    }

    return choiceBtn;
  }).join('');

  return `<div class="grid ${stepDef.gridClass || ''}" role="${isSingle ? 'radiogroup' : 'group'}" aria-label="${esc(stepDef.title)}">${items}</div>`;
}

function renderQuestionStep(stepDef) {
  const pct = Math.round((stepDef.id / 8) * 100);
  const pickedCount = getSelected(stepDef.id).length;
  const showCountPill = stepDef.type === 'multi';

  let fieldsMarkup = '';
  if (stepDef.type === 'names') {
    fieldsMarkup = renderNamesFields();
  } else if (stepDef.type === 'memory') {
    fieldsMarkup = renderMemoryFields(stepDef);
  } else {
    fieldsMarkup = renderChoiceGrid(stepDef);
  }

  let ctaLabel = 'Continuar';
  if (state.editing) {
    ctaLabel = 'Salvar e voltar';
  } else if (stepDef.id === 8) {
    ctaLabel = state.data.memoria.trim() ? 'Guardar lembrança e revisar' : 'Revisar minha música';
  }

  return `
    <div class="nav">
      ${backButton()}
      <div class="step-meta">
        <span>Passo ${stepDef.id} de 8</span>
        ${stepDef.eta ? `<span class="step-eta">· ${stepDef.eta}</span>` : ''}
      </div>
    </div>

    <div class="progress-track" role="progressbar" aria-label="Progresso do questionário" aria-valuemin="1" aria-valuemax="8" aria-valuenow="${stepDef.id}">
      <div class="progress-fill" style="width:${pct}%"></div>
    </div>

    <div class="step-head">
      <h1>${stepDef.title}</h1>
      <div class="step-sub-row">
        <p class="step-sub">${stepDef.subtitle}</p>
        ${showCountPill ? `<span class="count-pill" id="countPill">${pickedCount ? `${pickedCount} ${pickedCount === 1 ? 'marcada' : 'marcadas'}` : ''}</span>` : ''}
      </div>
    </div>

    ${fieldsMarkup}

    <div class="bottom-bar">
      <div role="alert" aria-live="polite" class="error-msg" id="error"></div>
      ${ctaButton(ctaLabel)}
    </div>
  `;
}

function renderReview() {
  const familia = cleanSurname(state.data.familia);
  const ritmo = getSelected(6)[0] || '';
  const voz = getSelected(7)[0] || '';
  const emocao = getSelected(5)[0] ? getSelected(5)[0].split(',')[0] : '';

  const editRows = STEPS.slice(1).map(s => {
    let val = '';
    if (s.id === 2) {
      val = `${state.data.nome} • Família ${familia}`;
    } else if (s.id === 8) {
      val = state.data.memoria.trim() || 'Em branco';
    } else {
      val = getSelected(s.id).join(', ') || '—';
    }
    return `
      <button type="button" class="edit-row" data-edit="${s.id}">
        <span>
          <span class="edit-row-label">${s.label}</span>
          <span class="edit-row-val">${esc(val)}</span>
        </span>
        <span class="edit-action">Editar</span>
      </button>
    `;
  }).join('');

  const futureQuestions = [
    { key: 'ceia', question: 'Vai tocar a música na ceia de Natal?' },
    { key: 'grupo', question: 'Vai mandar no grupo da família no WhatsApp?' }
  ];

  return `
    <div class="nav">
      ${backButton()}
      <div class="step-meta"><span>Sua homenagem</span></div>
    </div>

    <div class="step-head">
      <h1>Ficou com a cara de vocês?</h1>
    </div>

    <div class="review-card">
      <img src="media/familia-sm.webp" width="168" height="168" alt="" loading="lazy">
      <div>
        <div class="review-card-from">De ${esc(state.data.nome)}, com carinho</div>
        <h2>O Natal da Família ${esc(familia)}</h2>
        <div class="review-tags">
          ${ritmo ? `<span>${esc(ritmo)}</span>` : ''}
          ${voz ? `<span>${esc(voz)}</span>` : ''}
          ${emocao ? `<span>${esc(emocao)}</span>` : ''}
        </div>
      </div>
    </div>

    <details class="accordion">
      <summary>Conferir ou mudar respostas</summary>
      <div class="accordion-body">${editRows}</div>
    </details>

    <div class="future-grid">
      ${futureQuestions.map(({ key, question }) => `
        <div class="future-card">
          <fieldset class="future-fieldset">
            <legend>${question}</legend>
            <div class="yesno-group">
              ${['Sim', 'Não'].map(val => `
                <button type="button" class="choice" data-key="${key}" data-val="${val}" aria-pressed="${state.data[key] === val}">
                  <span class="choice-check" aria-hidden="true">${ICONS.check}</span>
                  <span class="choice-title">${val}</span>
                </button>
              `).join('')}
            </div>
          </fieldset>
        </div>
      `).join('')}
    </div>

    <div class="review-optional-note">Essas duas respostas são opcionais.</div>
    ${ctaButton(previaLigada() ? 'Ouvir 30 segundos da minha música' : 'Ver o presente e o preço')}
    ${previaLigada() ? `<p class="previa-aviso">A prévia é grátis. Suas respostas são enviadas a serviços de inteligência artificial só para criar a música. <a href="${esc(CONFIG.legal.urlPrivacidade)}" target="_blank" rel="noopener">Privacidade</a></p>` : ''}
  `;
}

function renderOffer() {
  const nome = esc(state.data.nome);
  const firstName = esc(getFirstName(state.data.nome));
  const familiaRaw = cleanSurname(state.data.familia);
  const familia = esc(familiaRaw);

  const ritmo = getSelected(6)[0] || STEPS[6].options[0].value;
  const voz = getSelected(7)[0] || STEPS[7].options[0].value;
  const ritmoOpt = STEPS[6].options.find(o => o.value === ritmo) || STEPS[6].options[0];
  const emocaoOpt = STEPS[5].options.find(o => o.value === getSelected(5)[0]);
  const tom = emocaoOpt ? emocaoOpt.tone : 'especial';

  const tradicaoOpt = STEPS[4].options.find(o => o.value === getSelected(4)[0]);
  const cena =
    state.data.ceia === 'Sim'
      ? 'na ceia'
      : state.data.grupo === 'Sim'
        ? 'no grupo da família'
        : tradicaoOpt?.scene || 'neste Natal';

  const scenePrompt =
    cena === 'no grupo da família'
      ? `<b>${firstName}</b>, quem vai responder primeiro quando você mandar a música no grupo da família?`
      : `<b>${firstName}</b>, quem vai puxar o coro quando a música tocar ${cena}?`;

  // Monta chips reais das respostas para reforçar personalização
  const briefChips = [
    ...getSelected(4).slice(0, 1),
    ...getSelected(3).slice(0, 2)
  ].slice(0, 3);

  const economia = Math.max(0, CONFIG.anterior - CONFIG.preco);
  const descontoPct = CONFIG.anterior > CONFIG.preco
    ? Math.round((economia / CONFIG.anterior) * 100)
    : 0;

  const ctaLabel = familiaRaw.length > 0 && familiaRaw.length <= 13
    ? `Quero a música da Família ${familia}`
    : 'Quero a minha música';

  const detalhe = state.data.memoria.trim();

  const faqs = [
    [
      'O que está incluído nesse valor?',
      `Uma canção exclusiva de 2min30 a 3 minutos em português brasileiro para a Família ${familia}, com letra e melodia feitas a partir das suas respostas, mais a letra em tamanho grande para cantar junto. O pagamento de ${formatCurrency(CONFIG.preco)} é único.`
    ],
    ...(previaPronta() ? [[
      'A música completa é igual à prévia?',
      'A prévia é uma amostra. A música completa é gravada depois da compra, com cerca de 3 minutos, e a voz, a melodia e a letra podem ser diferentes das que você ouviu.'
    ]] : []),
    [
      'Preciso saber escrever a letra ou rimar?',
      'Não. A letra e a música são criadas com inteligência artificial a partir do que você respondeu, preservando os nomes e o jeito da sua família.'
    ],
    [
      'Vou pagar alguma mensalidade depois?',
      'Não. É pagamento único, sem assinatura e sem cobrança recorrente.'
    ],
    [
      'Posso corrigir o nome ou mudar uma resposta?',
      'Sim. Toque em "Editar" no topo ou em "Voltar" para conferir e ajustar qualquer resposta antes de finalizar.'
    ],
    [
      'Como vou receber a música?',
      hasCheckout()
        ? 'Confira o canal e o prazo de entrega informados antes de confirmar o pagamento.'
        : 'Nesta demonstração você pode salvar o pedido no aparelho em JSON. A gravação e o envio automático ainda não estão ativos.'
    ]
  ];

  return `
    <div class="nav">
      ${backButton()}
      <button type="button" class="quick-edit-btn" data-goto="9">${ICONS.edit} Editar</button>
    </div>

    <section class="gift-card">
      <div class="sleeve">
        <div class="album" aria-hidden="true">
          <i class="vinyl"></i>
          <img src="media/familia-sm.webp" width="240" height="240" alt="" decoding="async">
        </div>
        <div class="dedication">
          <span class="dedication-badge">De ${nome}, com carinho</span>
          <h1>O Natal da Família <em>${familia}</em></h1>
        </div>
      </div>

      ${renderListenBar({ ritmo, voz, tom, sample: ritmoOpt.sample })}

      <div class="gift-body">
        ${briefChips.length ? `
          <div class="personal-brief">
            <span class="personal-brief-label">Na sua letra:</span>
            ${briefChips.map(c => `<span class="personal-chip">${esc(c)}</span>`).join('')}
          </div>
        ` : ''}

        <p class="scene-hook">${scenePrompt}</p>

        <ul class="value-list">
          <li><span class="value-check">${ICONS.check}</span><span><strong>Música exclusiva (2min30 a 3 min)</strong> em português com o nome da família</span></li>
          <li><span class="value-check">${ICONS.check}</span><span><strong>Letra grande</strong> pronta para cantar junto na ceia ou mandar no grupo</span></li>
          <li class="extra-item"><span class="value-check">${ICONS.check}</span><span><strong>Arquivo seu para sempre</strong> — entregue no WhatsApp e e-mail</span></li>
        </ul>
        <div class="mini-items">Música de 2min30 a 3 min + letra grande para cantar junto</div>

        <div class="deal-box">
          ${economia > 0 ? `
            <div class="saving-row">
              <del>De ${formatCurrency(CONFIG.anterior)}</del>
              <span class="discount-pill">${descontoPct ? `${descontoPct}% OFF · ` : ''}Economize ${formatCurrency(economia)}</span>
            </div>
          ` : ''}
          <div class="price-row">
            <strong class="price-value">${formatCurrency(CONFIG.preco)}</strong>
            <div class="price-terms">
              <strong>Pagamento único</strong>
              <span>Sem mensalidade · Pix ou cartão</span>
            </div>
          </div>
        </div>

        ${ctaButton(ctaLabel, { disabled: state.submitting, loading: state.submitting })}

        <div class="trust-seals">
          <span>${ICONS.shield} Pagamento seguro</span>
          <span>${ICONS.mail} WhatsApp e e-mail</span>
        </div>

        ${hasCheckout() ? '' : '<small class="demo-note">Demonstração local — sem cobrança ou envio real</small>'}
      </div>
    </section>

    <div role="alert" aria-live="polite" class="error-msg" id="error"></div>

    <section class="faq-section">
      ${detalhe ? `
        <details class="accordion memory-box">
          <summary>A lembrança que você contou</summary>
          <div class="accordion-body"><p>${esc(detalhe)}</p></div>
        </details>
      ` : ''}
      <details class="accordion faq-root">
        <summary>Dúvidas frequentes</summary>
        <div class="accordion-body">
          ${faqs.map(([q, a]) => `
            <details class="accordion" style="margin-top:10px">
              <summary>${q}</summary>
              <div class="accordion-body"><p>${a}</p></div>
            </details>
          `).join('')}
        </div>
      </details>
    </section>
  `;
}

function renderDemoConfirmation() {
  const familia = cleanSurname(state.data.familia);
  return `
    <div class="nav">
      ${backButton()}
      <div class="step-meta"><span>Demonstração</span></div>
    </div>

    <section class="done-card">
      ${artSprite(4)}
      <h1>Seu pedido de exemplo</h1>
      <div class="done-subtitle">O Natal da Família ${esc(familia)}</div>
      <p class="done-desc">
        Suas respostas ficaram salvas apenas neste aparelho. Nenhuma cobrança foi feita e a música completa não foi gerada neste modo de demonstração.
      </p>
      <div class="done-actions">
        ${ctaButton('Salvar minhas respostas (.json)')}
        <button type="button" class="btn-secondary" data-reset>Começar outra música</button>
      </div>
    </section>
  `;
}

let quizStylesLoaded = false;
function ensureQuizStyles() {
  if (quizStylesLoaded || document.querySelector('link[data-quiz-css]')) {
    quizStylesLoaded = true;
    return;
  }
  quizStylesLoaded = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'quiz.min.css?v=3';
  link.dataset.quizCss = '1';
  document.head.appendChild(link);
}

let natalPrefetched = false;
function prefetchSecondaryAssets() {
  if (natalPrefetched) return;
  natalPrefetched = true;
  const img = new Image();
  img.src = 'media/natal.webp';
}

function render({ skipHistory = false, replaceHistory = false, initial = false } = {}) {
  clearTimeout(state.autoAdvanceTimer);
  clearInterval(state.estudioTimer);
  clearTimeout(state.esperaTimer);
  stopSample();

  document.body.dataset.step = String(state.step);

  if (state.step > 0) {
    ensureQuizStyles();
    prefetchSecondaryAssets();
  }

  // Preserva o Hero estático já renderizado no HTML na carga inicial (zero CLS / zero re-render LCP)
  if (initial && state.step === 0 && !(hasProgress() && cleanSurname(state.data.familia)) && $('form[data-step="0"]', mainEl)) {
    CONFIG.onEvent('step_view', { step: 0 });
    return;
  }

  let content = '';
  if (state.step === 0) {
    content = renderHero();
  } else if (state.step >= 1 && state.step <= 8) {
    content = renderQuestionStep(STEPS[state.step]);
  } else if (state.step === 9) {
    content = renderReview();
  } else if (state.step === PREVIA) {
    content = renderPrevia();
  } else if (state.step === 10) {
    content = renderOffer();
    CONFIG.onEvent('offer_view', { valor: CONFIG.preco / 100, currency: 'BRL' });
  } else {
    content = renderDemoConfirmation();
  }

  const animClass = state.direction === 'back' ? 'step-enter-back' : 'step-enter-fwd';
  const formClass = state.step === 0 ? 'welcome' : `quiz ${animClass}`;

  mainEl.innerHTML = `<form data-step="${state.step}" class="${formClass}" novalidate>${content}</form>`;

  if (state.step === PREVIA) iniciarEstudio();
  if ($('.previa-play', mainEl)) agendarLiberacao();

  if (!skipHistory) {
    syncHistory(state.step, replaceHistory);
  }
  saveState();
  CONFIG.onEvent('step_view', { step: state.step });

  const heading = $('h1', mainEl);
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}

/* ==========================================================================
   Navegação & Interações
   ========================================================================== */

function goToStep(nextStep, direction = 'fwd', { replaceHistory = false } = {}) {
  state.direction = direction;
  state.step = nextStep;
  render({ replaceHistory });
}

function advanceStep() {
  let next = state.step + 1;
  if (state.editing) next = 9;
  else if (state.step === 9 && previaLigada()) next = PREVIA;
  else if (state.step === PREVIA) next = 10;
  state.editing = false;
  state.previousSnapshot = null;
  goToStep(next, 'fwd');
}

function showValidationError(message, focusTarget) {
  const errEl = $('#error', mainEl);
  if (errEl) {
    errEl.textContent = message;
    errEl.classList.remove('is-shake');
    void errEl.offsetWidth;
    errEl.classList.add('is-shake');
  }
  if (focusTarget) focusTarget.focus();
}

// Atualização reativa de inputs (Step 2 e Step 8)
mainEl.addEventListener('input', event => {
  const target = event.target;
  if (!target.name) return;

  state.data[target.name] = target.value;
  saveState();

  const errEl = $('#error', mainEl);
  if (errEl) errEl.textContent = '';

  if (state.step === 2) {
    const fromEl = $('#previewFrom', mainEl);
    const surnameEl = $('#previewSurname', mainEl);
    if (fromEl) fromEl.textContent = state.data.nome.trim() || 'Ana';
    if (surnameEl) surnameEl.textContent = cleanSurname(state.data.familia) || 'Silva';
  }

  if (state.step === 8) {
    const countEl = $('#charCount', mainEl);
    if (countEl) countEl.textContent = `${state.data.memoria.length} / 1200`;
    const ctaSpan = $('.cta > span:first-child', mainEl);
    if (ctaSpan && !state.editing) {
      ctaSpan.textContent = state.data.memoria.trim() ? 'Guardar lembrança e revisar' : 'Revisar minha música';
    }
  }
});

// Enter inteligente no Step 2: pula do campo Nome para o campo Sobrenome
mainEl.addEventListener('keydown', event => {
  if (event.key === 'Enter' && state.step === 2 && event.target.name === 'nome') {
    const familiaInput = $('input[name="familia"]', mainEl);
    if (familiaInput && !familiaInput.value.trim()) {
      event.preventDefault();
      familiaInput.focus();
    }
  }
});

// Delegação unificada de cliques
mainEl.addEventListener('click', event => {
  const btn = event.target.closest('button');
  if (!btn || btn.type === 'submit') return;

  const ds = btn.dataset;

  // Player de amostra
  if ('play' in ds) {
    toggleSample(btn);
    return;
  }

  // Prévia: tentar de novo ou seguir sem esperar
  if ('tentarPrevia' in ds) {
    gerarPrevia();
    render({ skipHistory: true });
    return;
  }
  if ('pularPrevia' in ds) {
    CONFIG.onEvent('preview_skip', {});
    advanceStep();
    return;
  }

  // Retomar progresso a partir da Home (retoma na etapa mais avançada alcançada)
  if ('resume' in ds) {
    const hasCompletedCore = Boolean(state.data.nome.trim() && state.data.familia.trim() && getSelected(7).length);
    const resumeStep = hasCompletedCore
      ? Math.max(9, Math.min(10, state.furthestStep || 9))
      : Math.max(1, Math.min(8, state.furthestStep || 1));
    goToStep(resumeStep, 'fwd');
    return;
  }

  // Atalho direto (ex: Editar na oferta -> volta para revisão com accordion aberto)
  if (ds.goto) {
    goToStep(Number(ds.goto), 'back');
    const acc = $('.accordion', mainEl);
    if (acc) acc.open = true;
    return;
  }

  // Chips de inspiração na etapa 8
  if ('starter' in ds) {
    const stepDef = STEPS[8];
    const starter = stepDef.starters[Number(ds.starter)];
    const textarea = $('textarea[name="memoria"]', mainEl);
    if (starter && textarea) {
      const current = textarea.value.trim();
      textarea.value = current ? `${current}\n${starter.text}` : starter.text;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    }
    return;
  }

  // Seleção de opções nas etapas 1, 3, 4, 5, 6, 7
  if ('choice' in ds) {
    const stepDef = STEPS[state.step];
    if (!stepDef || !stepDef.options) return;

    const chosenOpt = stepDef.options[Number(ds.choice)];
    if (!chosenOpt) return;

    const value = chosenOpt.value;
    const current = getSelected(state.step);

    if (stepDef.type === 'multi') {
      state.data.respostas[stepDef.key] = current.includes(value)
        ? current.filter(v => v !== value)
        : [...current, value];
    } else {
      state.data.respostas[stepDef.key] = [value];
    }

    const updated = getSelected(state.step);
    mainEl.querySelectorAll('[data-choice]').forEach(choiceBtn => {
      const optVal = stepDef.options[Number(choiceBtn.dataset.choice)].value;
      const pressed = updated.includes(optVal);
      choiceBtn.setAttribute('aria-pressed', String(pressed));
      const track = choiceBtn.closest('.track');
      if (track) track.classList.toggle('is-selected', pressed);
    });

    const countPill = $('#countPill', mainEl);
    if (countPill) {
      countPill.textContent = updated.length
        ? `${updated.length} ${updated.length === 1 ? 'marcada' : 'marcadas'}`
        : '';
    }

    const errEl = $('#error', mainEl);
    if (errEl) errEl.textContent = '';

    saveState();
    // Telemetria anônima: nunca envia escolhas sensíveis (ex: etapa 1 religião) nem PII
    CONFIG.onEvent('choice_select', { step: state.step, key: stepDef.key, count: updated.length });

    // Auto-avanço suave em etapas de escolha única (Etapas 1 e 7)
    if (stepDef.autoAdvance) {
      clearTimeout(state.autoAdvanceTimer);
      state.autoAdvanceTimer = setTimeout(() => {
        advanceStep();
      }, CONFIG.autoAdvanceMs);
    }
    return;
  }

  // Perguntas opcionais Sim/Não na Revisão (Etapa 9)
  if (ds.key && ds.val) {
    state.data[ds.key] = state.data[ds.key] === ds.val ? '' : ds.val;
    btn.closest('.yesno-group').querySelectorAll('button').forEach(b => {
      b.setAttribute('aria-pressed', String(state.data[ds.key] === b.dataset.val));
    });
    saveState();
    return;
  }

  // Editar uma etapa específica a partir da Revisão
  if (ds.edit) {
    state.previousSnapshot = JSON.parse(JSON.stringify(state.data));
    state.editing = true;
    goToStep(Number(ds.edit), 'back');
    return;
  }

  // Voltar (desempilha o histórico nativo quando disponível, sem criar loops)
  if ('back' in ds) {
    if (state.editing && state.previousSnapshot) {
      state.data = state.previousSnapshot;
      state.previousSnapshot = null;
      state.editing = false;
      goToStep(9, 'back', { replaceHistory: true });
    } else if (state.historyDepth > 0) {
      history.back();
    } else {
      const anterior = state.step === 10 && previaLigada() ? PREVIA : Math.ceil(state.step) - 1;
      goToStep(Math.max(0, anterior), 'back', { replaceHistory: true });
    }
    return;
  }

  // Reset completo (Começar outra música)
  if ('reset' in ds) {
    clearSavedState();
    descartarPrevia();
    state.data = createEmptyData();
    state.furthestStep = 0;
    state.requestId = generateRequestId();
    state.editing = false;
    state.previousSnapshot = null;
    goToStep(0, 'back', { replaceHistory: true });
    showToast('Pronto! Você pode criar uma nova música.');
  }
});

// Envio do formulário (validação gentil, checkout HTTPS ou download JSON)
mainEl.addEventListener('submit', async event => {
  event.preventDefault();
  clearTimeout(state.autoAdvanceTimer);

  if (state.step === 0) {
    CONFIG.onEvent('quiz_start', {});
    advanceStep();
    return;
  }

  // Validação da etapa 2 (nomes)
  if (state.step === 2) {
    state.data.nome = state.data.nome.trim();
    state.data.familia = state.data.familia.trim();
    if (!state.data.nome) {
      showValidationError('Escreva seu nome para continuar.', event.target.elements.nome);
      return;
    }
    if (!state.data.familia) {
      showValidationError('Escreva o sobrenome da família.', event.target.elements.familia);
      return;
    }
    if (!/\p{L}{2}/u.test(cleanSurname(state.data.familia))) {
      showValidationError('Escreva o sobrenome por extenso, com letras.', event.target.elements.familia);
      return;
    }
  } else if (state.step >= 1 && state.step <= 7 && !getSelected(state.step).length) {
    showValidationError('Escolha uma opção para continuar.', $('.choice', mainEl));
    return;
  }

  const payload = {
    requestId: state.requestId,
    nome: state.data.nome,
    familia: cleanSurname(state.data.familia),
    memoria: state.data.memoria.trim(),
    ceia: state.data.ceia,
    grupo: state.data.grupo,
    respostas: state.data.respostas,
    idioma: CONFIG.idioma,
    duracao: CONFIG.duracao
  };

  // Revisão → prévia: só gera de novo se alguma resposta mudou
  if (state.step === 9 && previaLigada()) {
    const mesma = state.previa.chave === chaveDaPrevia();
    if (!mesma || !['gerando', 'pronta'].includes(state.previa.status)) gerarPrevia();
    advanceStep();
    return;
  }

  if (state.step === PREVIA) {
    if (state.previa.status === 'convite') {
      gerarPrevia();
      render({ skipHistory: true });
      return;
    }
    CONFIG.onEvent('unlock_click', { ouviu: state.previa.ouviu });
    advanceStep();
    return;
  }

  // Etapa 11: Download do JSON no modo demonstração
  if (state.step === 11) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'meu-natal.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    CONFIG.onEvent('demo_save', { step: 11 });
    showToast('Arquivo meu-natal.json salvo!');
    return;
  }

  // Etapa 10 com link direto de checkout (Payt)
  if (state.step === 10 && CONFIG.checkoutUrl) {
    let destino;
    try {
      destino = new URL(CONFIG.checkoutUrl);
      if (destino.protocol !== 'https:') throw new Error('HTTPS obrigatório');
    } catch {
      showValidationError('Pagamento indisponível no momento. Tente novamente mais tarde.');
      return;
    }
    // Repassa só a origem do anúncio, nunca nome ou respostas.
    // A UTMify guarda a origem por 7 dias e junta o código que liga a venda à visita (window.utmParams)
    const repassar = (valor, chave) => {
      if (valor && /^(utm_\w+|src|sck|xcod|fbclid|gclid|gbraid|wbraid|ttclid)$/i.test(chave)) destino.searchParams.set(chave, valor);
    };
    new URLSearchParams(location.search).forEach(repassar);
    if (window.utmParams instanceof URLSearchParams) window.utmParams.forEach(repassar);
    CONFIG.onEvent('checkout_click', { valor: CONFIG.preco / 100, currency: 'BRL' });
    location.assign(destino.href);
    return;
  }

  // Etapa 10 com checkout real configurado (exige HTTPS no envio de dados pessoais)
  if (state.step === 10 && CONFIG.endpoint) {
    if (state.submitting) return;
    let endpointUrl;
    try {
      endpointUrl = new URL(CONFIG.endpoint);
      if (endpointUrl.protocol !== 'https:') throw new Error('HTTPS obrigatório');
    } catch {
      showValidationError('Checkout indisponível: o servidor de pagamento precisa usar HTTPS.');
      return;
    }

    state.submitting = true;
    CONFIG.onEvent('checkout_click', { valor: CONFIG.preco / 100, currency: 'BRL' });

    const ctaEl = $('.cta', mainEl);
    if (ctaEl) {
      ctaEl.disabled = true;
      ctaEl.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Abrindo pagamento seguro...</span>';
    }

    try {
      const response = await fetch(endpointUrl.href, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': state.requestId
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
      const json = await response.json();
      const checkoutUrl = new URL(json.checkoutUrl);
      if (!response.ok || checkoutUrl.protocol !== 'https:') {
        throw new Error('Checkout inválido');
      }
      location.assign(checkoutUrl.href);
    } catch {
      state.submitting = false;
      render({ skipHistory: true });
      showValidationError('Não foi possível abrir o pagamento agora. Tente novamente.');
    }
    return;
  }

  if (state.step === 10) {
    CONFIG.onEvent('checkout_click', { demo: true, valor: CONFIG.preco / 100, currency: 'BRL' });
  }

  advanceStep();
});

/* ==========================================================================
   Modal Legal (Privacidade, Termos/Reembolso e Contato — Transparência Ads)
   ========================================================================== */

const legalDialog = $('#legalDialog');
const legalTitle = $('#legalTitle');
const legalBody = $('#legalBody');
const legalClose = $('#legalClose');

function openLegalModal(topic) {
  const { legal } = CONFIG;

  if (topic === 'privacidade' && legal.urlPrivacidade) {
    window.open(legal.urlPrivacidade, '_blank', 'noopener,noreferrer');
    return;
  }
  if (topic === 'termos' && legal.urlTermos) {
    window.open(legal.urlTermos, '_blank', 'noopener,noreferrer');
    return;
  }

  const sections = {
    privacidade: {
      title: 'Política de Privacidade',
      html: `
        <p><strong>Uso dos dados:</strong> as respostas do questionário (nome, sobrenome, preferências musicais e lembrança opcional) são usadas exclusivamente para compor a letra e a música personalizada solicitada.</p>
        <p><strong>Armazenamento local:</strong> enquanto você responde, o progresso fica salvo no seu próprio navegador (<code>localStorage</code>) para evitar perda em recarregamentos. Você pode apagar tudo tocando em "Começar outra música" ou acessando com <code>?reset=1</code>.</p>
        <p><strong>Segurança e compartilhamento:</strong> ao pedir a prévia, o sobrenome, as preferências e a lembrança são enviados criptografados a serviços de inteligência artificial (OpenRouter, DeepSeek e Google) só para criar a música. Ao comprar, os dados são usados apenas para geração e entrega do pedido, em conformidade com a LGPD (Lei nº 13.709/2018). Não vendemos seus dados nem enviamos informações pessoais (PII) para pixels de anúncio.</p>
      `
    },
    termos: {
      title: 'Termos de Uso e Reembolso',
      html: `
        <p><strong>O que você adquire:</strong> responder ao questionário é gratuito e sem compromisso. Ao concluir a compra opcional, você recebe uma canção digital personalizada (2min30 a 3 min) criada com apoio de inteligência artificial a partir das suas respostas, acompanhada da letra em tamanho grande.</p>
        <p><strong>Preço e cobrança:</strong> pagamento único de ${formatCurrency(CONFIG.preco)}, sem assinatura ou cobrança recorrente. ${esc(legal.prazoEntrega)}</p>
        <p><strong>Direito de arrependimento (CDC):</strong> em conformidade com o art. 49 do Código de Defesa do Consumidor, você pode solicitar cancelamento ou reembolso em até 7 dias corridos após a compra pelo canal de atendimento.</p>
      `
    },
    contato: {
      title: 'Identificação e Contato',
      html: `
        <p><strong>Razão Social:</strong> ${esc(legal.empresa)} (${esc(legal.nomeFantasia || 'CONTABILIZARR')})</p>
        <p><strong>CNPJ:</strong> ${esc(legal.cnpj)}</p>
        <p><strong>E-mail de suporte:</strong> ${esc(legal.email)}</p>
        ${legal.whatsapp ? `<p><strong>WhatsApp:</strong> ${esc(legal.whatsapp)}</p>` : ''}
        <p><strong>Endereço:</strong> ${esc(legal.endereco)}</p>
      `
    }
  };

  const chosen = sections[topic];
  if (!chosen || !legalDialog) return;

  ensureQuizStyles();
  legalTitle.textContent = chosen.title;
  legalBody.innerHTML = chosen.html;
  if (typeof legalDialog.showModal === 'function') {
    legalDialog.showModal();
  }
}

document.querySelectorAll('[data-legal]').forEach(btn => {
  btn.addEventListener('click', () => openLegalModal(btn.dataset.legal));
});

if (legalClose && legalDialog) {
  legalClose.addEventListener('click', () => legalDialog.close());
  legalDialog.addEventListener('click', event => {
    if (event.target === legalDialog) legalDialog.close();
  });
}

/* ==========================================================================
   Inicialização & Prefetch sob demanda na primeira intenção de uso
   ========================================================================== */

const warmAssets = () => {
  ensureQuizStyles();
  prefetchSecondaryAssets();
};
['pointerdown', 'touchstart', 'focusin'].forEach(evt => {
  mainEl.addEventListener(evt, warmAssets, { once: true, passive: true });
});
document.querySelectorAll('[data-legal]').forEach(btn => {
  btn.addEventListener('pointerenter', ensureQuizStyles, { once: true, passive: true });
  btn.addEventListener('touchstart', ensureQuizStyles, { once: true, passive: true });
});

const restored = loadState();
if (state.step > 0) {
  ensureQuizStyles();
}
syncHistory(state.step, true);

const iniciar = () => {
  render({ skipHistory: true, initial: true });
  if (restored && state.step > 0) {
    showToast('Suas respostas foram recuperadas.');
  }
};
// Quem volta do pagamento reencontra a prévia pronta, sem gerar (e pagar) outra
if (state.previaSalva && state.step >= 9) {
  recuperarPrevia().finally(iniciar);
} else {
  iniciar();
}
