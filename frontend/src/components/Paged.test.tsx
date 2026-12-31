import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Paged } from './Paged';
const items = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
const list = (count: number) => <StrictMode><button>Altrove</button><Paged items={items(count)} label="Pezzi" render={n => <li key={n}>Pezzo {n}</li>} /></StrictMode>;
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
// Come da tastiera: il pulsante ha il focus quando viene attivato.
const press = (name: string) => { button(name).focus(); fireEvent.click(button(name)); };
describe('focus negli elenchi a pagine', () => {
  it('all’ultima e alla prima pagina passa all’indicazione della pagina, senza finire sul pulsante opposto', () => {
    render(list(45)); press('Successiva'); expect(button('Successiva')).toHaveFocus();
    press('Successiva'); expect(button('Successiva')).toBeDisabled(); expect(screen.getByText('Pagina 3 di 3')).toHaveFocus();
    press('Precedente'); expect(button('Precedente')).toHaveFocus(); press('Precedente'); expect(button('Precedente')).toBeDisabled(); expect(screen.getByText('Pagina 1 di 3')).toHaveFocus();
  });
  it('se una rilettura toglie la pagina successiva, il focus non si perde', () => {
    const page = render(list(45)); press('Successiva'); page.rerender(list(40)); expect(button('Successiva')).toBeDisabled(); expect(screen.getByText('Pagina 2 di 2')).toHaveFocus();
  });
  it('se una rilettura lascia una pagina sola, il focus passa all’elenco e non vi torna più da solo', () => {
    const page = render(list(21)); press('Successiva'); page.rerender(list(20)); expect(screen.queryByRole('navigation')).toBeNull(); expect(screen.getByRole('list', { name: 'Pezzi' })).toHaveFocus();
    screen.getByRole('list', { name: 'Pezzi' }).blur(); page.rerender(list(19)); expect(document.body).toHaveFocus();
  });
  it('non prende il focus a chi è altrove, né all’apertura né durante le riletture', () => {
    const page = render(list(45)); expect(document.body).toHaveFocus(); press('Successiva'); button('Altrove').focus();
    for (const count of [40, 21, 20, 45]) { page.rerender(list(count)); expect(button('Altrove')).toHaveFocus(); }
    button('Altrove').blur(); page.rerender(list(20)); expect(document.body).toHaveFocus();
  });
  it('la pagina scorre fino al focus solo se la persona ha cambiato pagina, non per una rilettura', () => {
    const focus = vi.spyOn(HTMLSpanElement.prototype, 'focus'); const page = render(list(45)); press('Successiva'); focus.mockClear(); press('Successiva'); expect(focus).toHaveBeenLastCalledWith({ preventScroll: false });
    press('Precedente'); focus.mockClear(); button('Successiva').focus(); page.rerender(list(40)); expect(screen.getByText('Pagina 2 di 2')).toHaveFocus(); expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
  });
  it('a riposo nulla in più riceve il focus, e l’indicazione della pagina non diventa una fermata con Tab', () => {
    render(list(21)); expect(screen.getByText('Pagina 1 di 2')).not.toHaveAttribute('tabindex'); expect(screen.getByRole('list')).not.toHaveAttribute('tabindex');
    press('Successiva'); expect(screen.getByText('Pagina 2 di 2')).toHaveAttribute('tabindex', '-1');
  });
});
