import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faltanParaLote, loteDe, textoPromo, totalConOferta } from './oferta.ts';
import type { OfertaItem } from './types.ts';

const o = (x: Partial<OfertaItem>): OfertaItem => ({ id: 1, nombre: 'p', badge: '', precioOferta: null, tipo: 'nxm', ...x });

test('3×2 en el carrito: igual que el servidor', () => {
  const tresPorDos = o({ tipo: 'nxm', lleva: 3, paga: 2 });
  assert.equal(totalConOferta(tresPorDos, 4657, 3), 9314);
  assert.equal(totalConOferta(tresPorDos, 4657, 4), 13971);
  assert.equal(loteDe(tresPorDos), 3);
});

test('2ª unidad y pack', () => {
  assert.equal(totalConOferta(o({ tipo: 'segunda_unidad', porcentaje: 50 }), 100, 3), 250);
  assert.equal(loteDe(o({ tipo: 'segunda_unidad', porcentaje: 50 })), 2);
  assert.equal(totalConOferta(o({ tipo: 'pack', lleva: 3, precioPack: 250 }), 100, 4), 350);
});

test('promo por cantidad: el grupo suma sabores y desde ahí todas a su precio (igual que el servidor)', () => {
  const promo = o({ tipo: 'cantidad', lleva: 3, precioPromo: 1089 });
  assert.equal(totalConOferta(promo, 1210, 2), 2420, 'solo 2 del grupo: precio lleno');
  assert.equal(totalConOferta(promo, 1210, 2, 3), 2178, '2 de este sabor + 1 de otro: llegan a 3');
  assert.equal(totalConOferta(promo, 1210, 4), 4356);
  assert.equal(totalConOferta(o({ tipo: 'cantidad', lleva: 3, precioPromo: 1500 }), 1210, 3), 3630, 'nunca cobra de más');
  assert.equal(loteDe(promo), 3);
  assert.equal(faltanParaLote(promo, 1), 2);
  assert.equal(faltanParaLote(promo, 5), 0, 'pasado el mínimo no hay «lote» que completar');
  assert.equal(textoPromo(promo, (n) => `$ ${n}`), 'Llevando 3 o más (podés combinar)');
});
