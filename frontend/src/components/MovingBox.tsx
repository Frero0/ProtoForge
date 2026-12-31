import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
/**
 * Un riquadro che segue l'elemento a cui si riferisce quando questo cambia elenco. L'elemento è sempre lo stesso: spostarlo
 * non lo ricrea, quindi non ripete l'annuncio e non riprende il focus a chi sta facendo altro.
 */
class Box {
  readonly element = document.createElement('div');
  private home: HTMLElement | null = null;
  private focused?: HTMLElement;
  settleAt(home: HTMLElement | null) { this.home = home; if (home && !this.element.isConnected) home.append(this.element); }
  move(to: HTMLElement | null) {
    const active = document.activeElement;
    if (active instanceof HTMLElement && this.element.contains(active)) this.focused = active;
    to?.append(this.element);
  }
  release() { this.move(this.home); }
  /**
   * Spostare un elemento gli toglie il focus: si restituisce senza far scorrere la pagina, che può cambiare anche da sola.
   * Con `reveal` la pagina scorre se serve: chi sta rispondendo a una domanda deve continuare a vederla.
   */
  restore(reveal = false) {
    const focused = this.focused; this.focused = undefined;
    if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: !reveal });
  }
}
export type MovingBox = Box;
export function useMovingBox() {
  const [box] = useState(() => new Box());
  // Quando il riquadro torna al posto di riserva non c'è un posto d'arrivo che restituisca il focus.
  useLayoutEffect(() => box.restore());
  return box;
}
/** Posto di riserva, sempre presente: accoglie il riquadro quando il suo elemento non è mostrato. */
export function BoxHome({ box, children }: { box: MovingBox; children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.settleAt(place.current); return () => box.settleAt(null); }, [box]);
  return <><div ref={place} />{createPortal(children, box.element)}</>;
}
export function BoxPlace({ box, reveal }: { box: MovingBox; reveal?: boolean }) {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.move(place.current); box.restore(reveal); return () => box.release(); }, [box, reveal]);
  return <div ref={place} />;
}
