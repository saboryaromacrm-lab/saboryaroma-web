/**
 * EL LINK DE UNA OFERTA (5/12/2026): `/tienda?ofertas=25,31` muestra solo los
 * productos de esas ofertas. Lo usan las piezas de la plataforma de marketing
 * (el QR del cierre, las historias y el texto del posteo). Un producto entra si
 * la oferta es la suya o la de alguna de sus opciones (paquetes fraccionados),
 * o si está entre sus `promos` (9/12/2026): ahí están también las «solo en
 * efectivo» y las que no ganan como «la» oferta del producto.
 */
import type { ItemCatalogo } from './types';

/** «25,31» → {25, 31}; lo que no es un id se ignora. */
export function idsOfertas(v?: string): Set<number> {
  return new Set((v ?? '').split(',').map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0));
}

export function esDeEstasOfertas(p: Pick<ItemCatalogo, 'oferta' | 'variantes'> & { promos?: number[] }, ids: Set<number>): boolean {
  if ((p.promos ?? []).some((id) => ids.has(id))) return true;
  return [p.oferta, ...(p.variantes ?? []).map((v) => v.oferta)].some((o) => !!o && ids.has(o.id));
}
