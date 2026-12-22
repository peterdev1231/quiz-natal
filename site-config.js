/**
 * Natal em Canção — Configuração Central (DX)
 * Edite este arquivo para atualizar preço, checkout, dados legais e contato
 * em todo o site (quiz + páginas institucionais).
 */
window.SITE_CONFIG = {
  /** Preço de referência ("De") em centavos. Ex: 9719 = R$ 97,19 (use 0 para ocultar ancoragem) */
  anterior: 9719,
  /** Preço atual ("Por") em centavos. Ex: 2990 = R$ 29,90 */
  preco: 2990,
  /** Rota HTTPS do servidor que cria o pedido e retorna { checkoutUrl: "https://..." } */
  endpoint: '',
  /** Link do checkout da Payt (https://...). Preenchido, o botão da oferta abre este link e repassa as UTMs do anúncio. payment=pix já abre com o Pix marcado */
  checkoutUrl: 'https://checkout.payt.com.br/ffdffd816eb1eda581ae80dad835f9ae?payment=pix',
  /** Prévia de 30 segundos com o sobrenome (functions/api/previa.js). Use ativa: false para voltar ao fluxo sem prévia */
  previa: { ativa: true, endpoint: '/api/previa' },
  /** Duração alvo da música gerada no servidor (segundos) */
  duracao: 165,
  idioma: 'pt-BR',
  /** Atraso suave (ms) antes de avançar automaticamente nas etapas de escolha única */
  autoAdvanceMs: 320,
  /** Chave do localStorage para salvar o progresso no aparelho */
  storageKey: 'natal_em_cancao_state_v2',

  /**
   * Dados institucionais e de atendimento.
   * Alimenta automaticamente index.html, como-funciona.html, privacidade.html, termos.html e contato.html.
   */
  legal: {
    marca: 'Natal em Canção',
    empresa: 'CONTABILIZARR LTDA',
    nomeFantasia: 'CONTABILIZARR',
    razaoSocial: 'CONTABILIZARR LTDA',
    cnpj: '17.348.648/0001-56',
    email: 'contato@natalemcancao.com.br',
    /** Opcional: preencha com o número (ex: '+55 (95) 99999-9999') para exibir automaticamente */
    whatsapp: '',
    horarioAtendimento: 'Segunda a sábado, das 9h às 18h (horário de Brasília)',
    endereco: 'Avenida Brigadeiro Eduardo Gomes, 1711 1, São Francisco, Boa Vista / RR, CEP 69305-005',
    dominio: 'https://natalcantado.online',
    prazoEntrega: 'Entrega digital por WhatsApp e e-mail conforme prazo exibido antes da confirmação do pagamento.',
    ultimaAtualizacao: 'Dezembro de 2026',
    urlPrivacidade: 'privacidade.html',
    urlTermos: 'termos.html'
  },

  /**
   * Hook opcional para analytics/pixels (Google Tag, Meta Pixel, TikTok Pixel).
   * COMPLIANCE: recebe apenas eventos anônimos (nunca envia PII nem escolha religiosa).
   */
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

/**
 * Hidrata automaticamente elementos marcados com [data-site="chave"]
 * e exibe/oculta blocos opcionais [data-site-block="chave"] (como WhatsApp).
 */
(function hydrateSiteFields() {
  const apply = () => {
    const cfg = window.SITE_CONFIG;
    if (!cfg || !cfg.legal) return;
    const formatMoney = c => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
    const values = {
      ...cfg.legal,
      preco: formatMoney(cfg.preco),
      anterior: formatMoney(cfg.anterior)
    };
    document.querySelectorAll('[data-site-block]').forEach(block => {
      const key = block.dataset.siteBlock;
      block.hidden = !String(values[key] || '').trim();
    });
    document.querySelectorAll('[data-site]').forEach(el => {
      const key = el.dataset.site;
      const val = String(values[key] || '').trim();
      if (!val) return;
      el.textContent = val;
      if (el.tagName === 'A' && key === 'email') {
        el.href = `mailto:${val}`;
      }
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }
})();
