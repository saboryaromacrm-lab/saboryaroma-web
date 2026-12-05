import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esDeEstasOfertas, idsOfertas } from './ofertasLink.ts';

const of = (id: number) => ({ id, nombre: 'o', badge: '', precioOferta: null, tipo: 'porcentaje' as const });

test('los ids del link: con la coma codificada o no, sin basura', () => {
  assert.deepEqual([...idsOfertas('25,31')], [25, 31]);
  assert.deepEqual([...idsOfertas(decodeURIComponent('25%2C31'))], [25, 31]);
  assert.deepEqual([...idsOfertas('x,0,-3, 7')], [7]);
  assert.equal(idsOfertas(undefined).size, 0);
});

test('un producto es de la oferta si la tiene él o alguna de sus opciones', () => {
  const ids = new Set([25]);
  assert.equal(esDeEstasOfertas({ oferta: of(25) }, ids), true);
  assert.equal(esDeEstasOfertas({ oferta: of(9) }, ids), false);
  assert.equal(esDeEstasOfertas({ oferta: null, variantes: [{ oferta: of(25) }] as never }, ids), true);
  assert.equal(esDeEstasOfertas({ oferta: null }, ids), false);
});
