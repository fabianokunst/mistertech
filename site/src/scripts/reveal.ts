/**
 * Animações de entrada ao rolar a página.
 *
 *  - [data-reveal="up|fade|left|right|scale|clip"] anima o próprio elemento (padrão: up);
 *  - [data-reveal-children="..."] anima cada filho direto, com a mesma variação;
 *  - [data-reveal-delay="200"] soma um atraso fixo (ms).
 *
 * Elementos que entram na tela juntos aparecem em cascata. A animação usa a Web Animations
 * API sem "fill" final: ao terminar, o elemento volta aos próprios estilos (hover, transições).
 * Só roda com a classe .reveal-on, ligada pelo BaseLayout (há JS, sem "reduzir movimento").
 */

type Variante = 'up' | 'fade' | 'left' | 'right' | 'scale' | 'clip';

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const CASCATA = 90; // ms entre elementos que entram juntos
const MAX_CASCATA = 6;

const nitido = { opacity: 1, filter: 'blur(0px)', transform: 'none' };

function quadros(el: HTMLElement, variante: Variante): Keyframe[] {
  switch (variante) {
    case 'fade':
      return [{ opacity: 0 }, { opacity: 1 }];
    case 'left':
      return [{ opacity: 0, filter: 'blur(6px)', transform: 'translate3d(-48px, 0, 0)' }, nitido];
    case 'right':
      return [{ opacity: 0, filter: 'blur(6px)', transform: 'translate3d(48px, 0, 0)' }, nitido];
    case 'scale':
      return [{ opacity: 0, filter: 'blur(6px)', transform: 'scale(0.92)' }, nitido];
    case 'clip': {
      const raio = getComputedStyle(el).borderRadius || '0px';
      return [
        { opacity: 0, clipPath: `inset(12% 12% 12% 12% round ${raio})`, transform: 'scale(1.04)' },
        { opacity: 1, clipPath: `inset(0% 0% 0% 0% round ${raio})`, transform: 'none' },
      ];
    }
    default:
      return [{ opacity: 0, filter: 'blur(6px)', transform: 'translate3d(0, 32px, 0)' }, nitido];
  }
}

function revelar(el: HTMLElement, ordem: number) {
  const variante = (el.dataset.reveal || 'up') as Variante;
  const delay = Number(el.dataset.revealDelay ?? 0) + Math.min(ordem, MAX_CASCATA) * CASCATA;
  el.classList.add('is-revealed');
  el.animate(quadros(el, variante), {
    duration: variante === 'fade' ? 800 : variante === 'clip' ? 1300 : 1000,
    delay,
    easing: EASE,
    fill: 'backwards',
  });
}

function iniciar() {
  const raiz = document.documentElement;
  if (!raiz.classList.contains('reveal-on')) return;
  (window as Window & { __mtReveal?: boolean }).__mtReveal = true;

  // Filhos de [data-reveal-children] viram [data-reveal] com a variação do pai.
  document.querySelectorAll<HTMLElement>('[data-reveal-children]').forEach((pai) => {
    const variante = pai.dataset.revealChildren || 'up';
    for (const filho of pai.children) {
      if (!filho.hasAttribute('data-reveal')) filho.setAttribute('data-reveal', variante);
    }
  });

  const observador = new IntersectionObserver(
    (entradas) => {
      let ordem = 0;
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        observador.unobserve(entrada.target);
        revelar(entrada.target as HTMLElement, ordem++);
      }
    },
    // Anima quando o topo do elemento passa de ~90% da altura da tela.
    { rootMargin: '0px 0px -10% 0px', threshold: 0 },
  );

  document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => observador.observe(el));
}

iniciar();
