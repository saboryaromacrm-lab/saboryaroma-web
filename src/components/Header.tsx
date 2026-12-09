'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCart } from '@/lib/cart';
import { imgSrc } from '@/lib/api';
import { busquedaHecha } from '@/lib/analytics';
import { money, norm } from '@/lib/format';
import { MiniCart } from '@/components/MiniCart';
import { BotonCuenta } from '@/components/Ingreso';
import { ModoSwitch } from '@/components/ElegirModo';
import { NUTRIOFERTAS, URL_NUTRIOFERTAS } from '@/lib/nutriofertas';
import { NUTRIRESCATE, URL_NUTRIRESCATE } from '@/lib/nutrirescate';
import type { Termino } from '@/lib/types';
import styles from './Header.module.css';

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const CIERRE_MS = 220;

type Fly = 'categorias' | 'marcas' | 'etiquetas' | null;
type Accordion = 'categorias' | 'marcas' | 'etiquetas' | null;

function abrirInfoCompra() {
  window.dispatchEvent(new Event('sa:abrir-popup'));
}

const AVISO_MS = 4500;

/** Los íconos del menú del celular: trazos de 24×24 que toman el color del texto. */
const ICONOS_MENU = {
  inicio: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  tienda: <><path d="M5 8h14l-1.2 12H6.2z" /><path d="M9 8a3 3 0 0 1 6 0" /></>,
  categorias: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
  marcas: <path d="m12 3.5 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />,
  etiquetas: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.4" /></>,
};

function IconoMenu({ nombre }: { nombre: keyof typeof ICONOS_MENU }) {
  return (
    <span className={styles.mIcono} aria-hidden>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {ICONOS_MENU[nombre]}
      </svg>
    </span>
  );
}

/**
 * LOS AVISOS DE LA BARRA DE ARRIBA, rotando (17/10/2026): uno cada 4,5 s, con
 * un fundido. Son los que se cargan en el ERP; con uno solo no gira.
 */
function AvisosRotativos({ avisos }: { avisos: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (avisos.length < 2) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % avisos.length), AVISO_MS);
    return () => clearInterval(t);
  }, [avisos.length]);
  return <span key={i} className={styles.aviso}>{avisos[i % avisos.length]}</span>;
}

export function Header() {
  const { cantidadTotal, catalogo, conPrecios, modo, config } = useCart();
  const minorista = modo === 'minorista';
  /** Minorista con ofertas vigentes: el acceso a NutriOfertas va en el encabezado y en el menú del celular. */
  const conNutriOfertas = minorista && (catalogo?.items.some((p) => p.oferta) ?? false);
  /** Con algo próximo a vencer en stock (20/10/2026), NutriRescate en el menú, en los dos modos. */
  const conRescate = catalogo?.items.some((p) => p.porVencer && p.enStock) ?? false;
  const router = useRouter();
  const pathname = usePathname();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [fly, setFly] = useState<Fly>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [accordion, setAccordion] = useState<Accordion>(null);
  const [filtroMarca, setFiltroMarca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [filtroEtiqueta, setFiltroEtiqueta] = useState('');
  /** En el celular: qué categoría tiene abiertas sus subcategorías. */
  const [catAbierta, setCatAbierta] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [buscadorAbierto, setBuscadorAbierto] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);
  const marcasScrollRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const cierreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const cartCierreTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cartWrapRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  /** En la portada minorista el encabezado va transparente sobre el hero hasta que se baja un poco. */
  const sobreHero = minorista && pathname === '/';
  const [bajado, setBajado] = useState(false);
  useEffect(() => {
    if (!sobreHero) return undefined;
    const mirar = () => setBajado(window.scrollY > 24);
    mirar();
    window.addEventListener('scroll', mirar, { passive: true });
    return () => window.removeEventListener('scroll', mirar);
  }, [sobreHero]);
  /* El hero necesita saber cuánto mide el encabezado para meterse debajo (`--sa-header-h`). */
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return undefined;
    const medir = () => document.documentElement.style.setProperty('--sa-header-h', `${el.offsetHeight}px`);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--sa-header-h'); };
  }, []);

  const cancelarCierre = useCallback(() => {
    if (cierreTimer.current) { clearTimeout(cierreTimer.current); cierreTimer.current = null; }
  }, []);

  const abrirCarrito = useCallback(() => {
    if (cartCierreTimer.current) { clearTimeout(cartCierreTimer.current); cartCierreTimer.current = null; }
    setCarritoAbierto(true);
  }, []);

  const programarCierreCarrito = useCallback(() => {
    if (cartCierreTimer.current) clearTimeout(cartCierreTimer.current);
    cartCierreTimer.current = setTimeout(() => setCarritoAbierto(false), CIERRE_MS);
  }, []);

  /** Abre al instante (hover o click) — así el submenú reacciona apenas el mouse se acerca. */
  const abrirFly = useCallback((tipo: Exclude<Fly, null>, trigger: HTMLDivElement) => {
    cancelarCierre();
    triggerRef.current = trigger;
    setFly(tipo);
  }, [cancelarCierre]);

  /** Cierra con un pequeño retraso: si el mouse va del botón al submenú (cruzando el hueco), da tiempo a que no se corte. */
  const programarCierre = useCallback(() => {
    cancelarCierre();
    cierreTimer.current = setTimeout(() => { setFly(null); setMenuPos(null); }, CIERRE_MS);
  }, [cancelarCierre]);

  const alClickFly = useCallback((tipo: Exclude<Fly, null>, trigger: HTMLDivElement) => {
    cancelarCierre();
    triggerRef.current = trigger;
    setFly((v) => (v === tipo ? null : tipo));
  }, [cancelarCierre]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) setBuscadorAbierto(false);
      if (navRef.current && !navRef.current.contains(e.target as Node)) { cancelarCierre(); setFly(null); setMenuPos(null); }
      if (cartWrapRef.current && !cartWrapRef.current.contains(e.target as Node)) setCarritoAbierto(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setBuscadorAbierto(false); cancelarCierre(); setFly(null); setMenuPos(null); setCarritoAbierto(false); setMenuAbierto(false); }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [cancelarCierre]);

  useEffect(() => () => {
    cancelarCierre();
    if (cartCierreTimer.current) clearTimeout(cartCierreTimer.current);
  }, [cancelarCierre]);

  /**
   * Posiciona el submenú en coordenadas de viewport (position:fixed) en vez de anclarlo al botón:
   * los menús anchos (Marcas, 860px) se salían de la pantalla si el botón no estaba cerca del borde
   * izquierdo. Se mide después de pintar (oculto) y se recalcula al abrir o al cambiar el tamaño de ventana.
   */
  useLayoutEffect(() => {
    if (!fly) return;
    const medir = () => {
      const menu = megaMenuRef.current;
      const trigger = triggerRef.current;
      if (!menu || !trigger) return;
      const triggerRect = trigger.getBoundingClientRect();
      const menuWidth = menu.getBoundingClientRect().width;
      const left = Math.min(
        Math.max(triggerRect.left - 20, 12),
        Math.max(12, window.innerWidth - menuWidth - 12),
      );
      setMenuPos({ top: triggerRect.bottom + 12, left });
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [fly]);

  const marcasPorLetra = useMemo(() => {
    const todas = catalogo?.marcas ?? [];
    const filtradas = filtroMarca.trim()
      ? todas.filter((m) => norm(m.nombre).includes(norm(filtroMarca.trim())))
      : todas;
    const mapa = new Map<string, typeof todas>();
    for (const m of filtradas) {
      // Las que empiezan con un número o un signo van juntas en «#», al final: antes desaparecían del menú.
      const inicial = norm(m.nombre)[0]?.toUpperCase() ?? '#';
      const letra = LETRAS.includes(inicial) ? inicial : '#';
      const arr = mapa.get(letra);
      if (arr) arr.push(m); else mapa.set(letra, [m]);
    }
    return [...LETRAS, '#'].filter((l) => mapa.has(l)).map((letra) => ({ letra, marcas: mapa.get(letra)! }));
  }, [catalogo, filtroMarca]);

  /** La fila de letras del menú de Marcas: lleva el scroll del panel a esa letra. */
  const irALetra = (letra: string) => {
    const box = marcasScrollRef.current;
    const sec = box?.querySelector<HTMLElement>(`[data-letra="${letra}"]`);
    if (box && sec) box.scrollTo({ top: sec.offsetTop - box.offsetTop, behavior: 'smooth' });
  };

  /** Las etiquetas (sin TACC, vegano…), con el mismo buscador que Categorías y Marcas. */
  const etiquetasFiltradas = useMemo(() => {
    const q = norm(filtroEtiqueta.trim());
    return (catalogo?.etiquetas ?? []).filter((t) => !q || norm(t.nombre).includes(q));
  }, [catalogo, filtroEtiqueta]);

  /**
   * EL ÁRBOL DE CATEGORÍAS (2/10/2026): cada categoría con sus subcategorías,
   * y el buscador del menú. Si el texto coincide con la categoría, se ve entera;
   * si solo coincide con alguna subcategoría, la categoría queda con esas nada
   * más — así «yerba» encuentra «Infusiones › Yerbas» sin saber dónde está.
   */
  const arbolCategorias = useMemo(() => {
    const subsDe = new Map<number, Termino[]>();
    for (const s of catalogo?.subcategorias ?? []) {
      if (s.categoriaId == null) continue;
      const arr = subsDe.get(s.categoriaId);
      if (arr) arr.push(s); else subsDe.set(s.categoriaId, [s]);
    }
    const q = norm(filtroCategoria.trim());
    return (catalogo?.categorias ?? []).flatMap((c) => {
      const subs = subsDe.get(c.id) ?? [];
      if (!q || norm(c.nombre).includes(q)) return [{ ...c, subs, coincidenSubs: false }];
      const coinciden = subs.filter((s) => norm(s.nombre).includes(q));
      return coinciden.length ? [{ ...c, subs: coinciden, coincidenSubs: true }] : [];
    });
  }, [catalogo, filtroCategoria]);

  const sugerencias = useMemo(() => {
    const q = norm(busqueda.trim());
    if (!q || !catalogo) return [];
    return catalogo.items
      .filter((p) => norm(p.nombre).includes(q) || norm(p.marca).includes(q))
      .slice(0, 6);
  }, [busqueda, catalogo]);

  const irAFiltro = (clave: 'cat' | 'marca' | 'tag', id: number) => {
    setFly(null);
    setMenuAbierto(false);
    setFiltroMarca('');
    setFiltroCategoria('');
    setFiltroEtiqueta('');
    router.push(`/tienda?${clave}=${id}`);
  };

  /** Una subcategoría: va con su categoría, así la página arma la miga «Categoría › Subcategoría». */
  const irASub = (catId: number, subId: number) => {
    setFly(null);
    setMenuAbierto(false);
    setFiltroCategoria('');
    router.push(`/tienda?cat=${catId}&sub=${subId}`);
  };

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    const q = busqueda.trim();
    if (q) busquedaHecha(q);
    router.push(q ? `/tienda?q=${encodeURIComponent(q)}` : '/tienda');
    setBuscadorAbierto(false);
    setMenuAbierto(false);
  };

  const activo = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const megaMenuStyle: React.CSSProperties = menuPos
    ? { top: menuPos.top, left: menuPos.left, visibility: 'visible' }
    : { top: -9999, left: -9999, visibility: 'hidden' };

  return (
    <header ref={headerRef} className={`${styles.header} ${sobreHero && !bajado ? styles.transparente : ''}`}>
      {/* El cartel dice en qué modo estás (0173) y deja pasar al otro. */}
      <div className={styles.topBar}>
        <p className={styles.topBarText}>
          {minorista && (catalogo?.sitio?.minorista?.avisos.length ?? 0) > 0
            ? <AvisosRotativos avisos={catalogo!.sitio.minorista!.avisos} />
            : (
              <span className={styles.aviso}>
                {minorista
                  ? `🛒 Sin mínimo de compra${config.envioGratisDesde > 0 ? ` · envío gratis desde ${money(config.envioGratisDesde)}` : ''}.`
                  : '🏪 Tienda mayorista — las mejores marcas con nosotros.'}
              </span>
            )}
          {/* En el celular de la minorista va adentro del menú (25/10/2026, pedido del dueño). */}
          <span className={styles.modoArriba}><ModoSwitch /></span>
        </p>
      </div>

      <div className={styles.main}>
        <div className={`container ${styles.mainInner}`}>
          <Link href="/" className={styles.logo} aria-label="Ir al inicio">
            {catalogo?.sitio?.logoUrl
              ? <img src={imgSrc(catalogo.sitio.logoUrl)} alt="Sabor y Aroma" className={styles.logoImg} />
              : 'Sabor y Aroma'}
          </Link>

          <nav ref={navRef} className={styles.nav} aria-label="Navegación principal">
            <Link href="/" className={`${styles.navLink} ${activo('/') ? styles.navLinkActive : ''}`}>Inicio</Link>
            <Link href="/tienda" className={`${styles.navLink} ${activo('/tienda') ? styles.navLinkActive : ''}`}>Tienda</Link>

            <div
              className={`${styles.flyWrap} ${fly === 'categorias' ? styles.flyOpen : ''}`}
              onMouseEnter={(e) => abrirFly('categorias', e.currentTarget)}
              onMouseLeave={programarCierre}
            >
              <button
                type="button"
                className={styles.navLink}
                onClick={(e) => alClickFly('categorias', e.currentTarget.parentElement as HTMLDivElement)}
                aria-expanded={fly === 'categorias'}
              >
                Categorías <span className={styles.navArrow}>▾</span>
              </button>
              {fly === 'categorias' && (
                <div ref={megaMenuRef} className={`${styles.megaMenu} ${styles.megaMenuCats}`} style={megaMenuStyle}>
                  <input
                    type="text"
                    autoFocus
                    placeholder="Buscar una categoría o subcategoría..."
                    value={filtroCategoria}
                    onChange={(e) => setFiltroCategoria(e.target.value)}
                    className={styles.megaMenuSearch}
                    aria-label="Buscar una categoría o subcategoría"
                  />
                  {arbolCategorias.length === 0 ? (
                    <p className={styles.megaMenuVacio}>No encontramos categorías con ese nombre.</p>
                  ) : (
                    <div className={styles.catsScroll}>
                    <div className={styles.catsGrid}>
                      {arbolCategorias.map((c) => (
                        <div key={c.id} className={styles.catBloque}>
                          <button type="button" onClick={() => irAFiltro('cat', c.id)} className={styles.catTitulo} title={`Ver todo ${c.nombre}`}>
                            <span>{c.nombre}</span>
                            <span className={styles.catCount}>{c.count}</span>
                          </button>
                          {c.subs.map((s) => (
                            <button key={s.id} type="button" onClick={() => irASub(c.id, s.id)} className={styles.catSub}>
                              <span>{s.nombre}</span>
                              <span className={styles.catCount}>{s.count}</span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className={`${styles.flyWrap} ${fly === 'marcas' ? styles.flyOpen : ''}`}
              onMouseEnter={(e) => abrirFly('marcas', e.currentTarget)}
              onMouseLeave={programarCierre}
            >
              <button
                type="button"
                className={styles.navLink}
                onClick={(e) => alClickFly('marcas', e.currentTarget.parentElement as HTMLDivElement)}
                aria-expanded={fly === 'marcas'}
              >
                Marcas <span className={styles.navArrow}>▾</span>
              </button>
              {fly === 'marcas' && (
                <div ref={megaMenuRef} className={`${styles.megaMenu} ${styles.megaMenuCats}`} style={megaMenuStyle}>
                  <input
                    type="text"
                    autoFocus
                    placeholder="Buscar una marca..."
                    value={filtroMarca}
                    onChange={(e) => setFiltroMarca(e.target.value)}
                    className={styles.megaMenuSearch}
                    aria-label="Buscar una marca"
                  />
                  {marcasPorLetra.length === 0 ? (
                    <p className={styles.megaMenuVacio}>No encontramos marcas con ese nombre.</p>
                  ) : (
                    /* LAS MARCAS CON SU LOGO (17/10/2026, pedido del dueño): una grilla de
                       tarjetas por letra —logo, nombre y cuántos productos—. Sin logo
                       cargado, el dibujo genérico, como en el carrusel de la portada. */
                    <>
                      {marcasPorLetra.length > 1 && (
                        <nav className={styles.marcasLetras} aria-label="Ir a una letra">
                          {marcasPorLetra.map(({ letra }) => (
                            <button key={letra} type="button" onClick={() => irALetra(letra)}>{letra}</button>
                          ))}
                        </nav>
                      )}
                      <div ref={marcasScrollRef} className={styles.catsScroll}>
                        {marcasPorLetra.map(({ letra, marcas }) => (
                          <section key={letra} data-letra={letra} className={styles.marcasLetra} aria-label={`Marcas con ${letra}`}>
                            <div className={`${styles.catTitulo} ${styles.catTituloFijo}`}>
                              <span>{letra}</span>
                              <span className={styles.catCount}>{marcas.length} {marcas.length === 1 ? 'marca' : 'marcas'}</span>
                            </div>
                            <div className={styles.marcasGrid}>
                              {marcas.map((m) => (
                                <button key={m.id} type="button" onClick={() => irAFiltro('marca', m.id)} className={styles.marcaTile} title={`Ver los productos de ${m.nombre}`}>
                                  <span className={styles.marcaLogo}>
                                    <img src={imgSrc(m.imagenUrl) || '/placeholder-marca.svg'} alt="" loading="lazy" />
                                  </span>
                                  <span className={styles.marcaNombre}>{m.nombre}</span>
                                  <span className={styles.catCount}>{m.count} {m.count === 1 ? 'producto' : 'productos'}</span>
                                </button>
                              ))}
                            </div>
                          </section>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div
              className={`${styles.flyWrap} ${fly === 'etiquetas' ? styles.flyOpen : ''}`}
              onMouseEnter={(e) => abrirFly('etiquetas', e.currentTarget)}
              onMouseLeave={programarCierre}
            >
              <button
                type="button"
                className={styles.navLink}
                onClick={(e) => alClickFly('etiquetas', e.currentTarget.parentElement as HTMLDivElement)}
                aria-expanded={fly === 'etiquetas'}
              >
                Etiquetas <span className={styles.navArrow}>▾</span>
              </button>
              {fly === 'etiquetas' && (
                <div ref={megaMenuRef} className={`${styles.megaMenu} ${styles.megaMenuEtiquetas}`} style={megaMenuStyle}>
                  {(catalogo?.etiquetas ?? []).length > 8 && (
                    <input
                      type="text"
                      autoFocus
                      placeholder="Buscar una etiqueta..."
                      value={filtroEtiqueta}
                      onChange={(e) => setFiltroEtiqueta(e.target.value)}
                      className={styles.megaMenuSearch}
                      aria-label="Buscar una etiqueta"
                    />
                  )}
                  {etiquetasFiltradas.length === 0 ? (
                    <p className={styles.megaMenuVacio}>{filtroEtiqueta.trim() ? 'No encontramos etiquetas con ese nombre.' : 'No hay opciones disponibles.'}</p>
                  ) : (
                    <div className={styles.catsScroll}>
                      <div className={styles.catBloque}>
                        <div className={`${styles.catTitulo} ${styles.catTituloFijo}`}>
                          <span>Etiquetas</span>
                          <span className={styles.catCount}>{etiquetasFiltradas.length} {etiquetasFiltradas.length === 1 ? 'opción' : 'opciones'}</span>
                        </div>
                        <div className={styles.catsGridChico}>
                          {etiquetasFiltradas.map((t) => (
                            <button key={t.id} type="button" onClick={() => irAFiltro('tag', t.id)} className={styles.catSub}>
                              <span>{t.nombre}</span>
                              <span className={styles.catCount}>{t.count}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            {conRescate && <Link href={URL_NUTRIRESCATE} className={styles.navLink}>⏳ {NUTRIRESCATE}</Link>}
          </nav>

          <div className={styles.actions}>
            {/* El cartel de compra es solo de la mayorista (layout.tsx): en la minorista el botón no va (17/10/2026). */}
            {!minorista && (
              <button type="button" className={styles.infoBtn} onClick={abrirInfoCompra}>
                <span aria-hidden>ⓘ</span> Info de compra
              </button>
            )}

            <div ref={searchWrapRef} className={styles.search}>
              <form onSubmit={buscar} className={styles.searchForm}>
                <input
                  type="search"
                  placeholder="Buscar productos..."
                  value={busqueda}
                  onFocus={() => setBuscadorAbierto(true)}
                  onChange={(e) => { setBusqueda(e.target.value); setBuscadorAbierto(true); }}
                  className={styles.searchInput}
                />
                <button type="submit" className={styles.searchBtn} aria-label="Buscar">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </button>
              </form>
              {buscadorAbierto && busqueda.trim() && (
                <div className={styles.searchDropdown}>
                  {sugerencias.length === 0 ? (
                    <p className={styles.searchSinResultados}>Sin resultados para &ldquo;{busqueda.trim()}&rdquo;.</p>
                  ) : (
                    <>
                      {sugerencias.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={styles.searchItem}
                          onClick={() => { busquedaHecha(busqueda); setBusqueda(p.nombre); router.push(`/tienda?q=${encodeURIComponent(p.nombre)}`); setBuscadorAbierto(false); }}
                        >
                          <img src={imgSrc(p.imagenUrl) || '/placeholder-producto.svg'} alt="" className={styles.searchItemImg} />
                          <span className={styles.searchItemInfo}>
                            <span className={styles.searchItemName}>{p.nombre}</span>
                            <span className={styles.searchItemBrand}>{p.marca}</span>
                          </span>
                          {(conPrecios || p.precioVisible) && <span className={styles.searchItemPrice}>{money(p.oferta?.precioOferta ?? p.precio)}</span>}
                        </button>
                      ))}
                      <button type="button" className={styles.searchVerTodo} onClick={buscar}>
                        Ver todos los resultados para &ldquo;{busqueda}&rdquo;
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <BotonCuenta className={styles.cuentaEscritorio} />
            {/* Minorista: las NutriOfertas a un toque, como botón propio del encabezado (17/10/2026). */}
            {conNutriOfertas && (
              <Link href={URL_NUTRIOFERTAS} className={styles.ofertasPill}>🔥 {NUTRIOFERTAS}</Link>
            )}

            <div ref={cartWrapRef} className={styles.cartWrap} onMouseEnter={abrirCarrito} onMouseLeave={programarCierreCarrito}>
              <Link id="header-cart-link" href="/carrito" className={styles.cartLink} aria-label="Ver carrito" aria-expanded={carritoAbierto}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
                <span id="header-cart-count" className={styles.cartCount}>{cantidadTotal}</span>
              </Link>
              {carritoAbierto && (
                <div className={styles.cartDropdown}>
                  <MiniCart onNavigate={() => setCarritoAbierto(false)} />
                </div>
              )}
            </div>
            {/* Abierto, el mismo botón es la ✕ que lo cierra (26/10/2026, pedido del dueño). */}
            <button
              type="button"
              className={styles.mobileToggle}
              aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={menuAbierto}
              onClick={() => setMenuAbierto((v) => !v)}
            >
              {menuAbierto ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </div>

      {/* El menú del celular flota sobre la página (no la empuja) y se cierra tocando afuera. */}
      {menuAbierto && (
        <>
          <div className={styles.mobileMenuFondo} onClick={() => setMenuAbierto(false)} aria-hidden />
          <div className={styles.mobileMenu}>
            {/* Arriba, en una línea: quién es (o «Ingresar») y, chico, el cambio de tienda (26/10/2026). */}
            <div className={styles.mCuenta}>
              <BotonCuenta className={styles.cuentaMovil} />
              {minorista && <ModoSwitch className={styles.modoMenu} alCambiar={() => setMenuAbierto(false)} />}
            </div>
            <form onSubmit={buscar} className={styles.mobileSearch}>
              <svg className={styles.mobileSearchIcono} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                placeholder="Buscar productos..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className={styles.searchInput}
              />
            </form>
            <nav className={styles.mobileNav}>
              <Link href="/" className={styles.mobileNavLink} onClick={() => setMenuAbierto(false)}><IconoMenu nombre="inicio" />Inicio<span className={styles.mFlecha} aria-hidden>›</span></Link>
              <Link href="/tienda" className={styles.mobileNavLink} onClick={() => setMenuAbierto(false)}><IconoMenu nombre="tienda" />Tienda<span className={styles.mFlecha} aria-hidden>›</span></Link>

              <div className={styles.mobileAccordion}>
                <button
                  type="button"
                  className={styles.mobileAccordionToggle}
                  onClick={() => setAccordion((v) => (v === 'categorias' ? null : 'categorias'))}
                  aria-expanded={accordion === 'categorias'}
                >
                  <IconoMenu nombre="categorias" />Categorías <span className={`${styles.navArrow} ${accordion === 'categorias' ? styles.navArrowOpen : ''}`}>▾</span>
                </button>
                {accordion === 'categorias' && (
                  <div className={`${styles.mobileAccordionContent} ${styles.mobileCats}`}>
                    <input
                      type="text"
                      placeholder="Buscar categoría o subcategoría..."
                      value={filtroCategoria}
                      onChange={(e) => setFiltroCategoria(e.target.value)}
                      className={styles.mobileBrandsSearch}
                      aria-label="Buscar categoría o subcategoría"
                    />
                    {arbolCategorias.length === 0 && <p className={styles.megaMenuVacio}>No encontramos categorías con ese nombre.</p>}
                    {arbolCategorias.map((c) => {
                      /* Con búsqueda, las que coinciden por una subcategoría se abren solas: lo buscado queda a la vista. */
                      const abierta = c.subs.length > 0 && (catAbierta === c.id || (c.coincidenSubs && !!filtroCategoria.trim()));
                      return (
                        <div key={c.id} className={styles.mobileCat}>
                          <div className={styles.mobileCatFila}>
                            <button type="button" className={styles.mobileCatNombre} onClick={() => irAFiltro('cat', c.id)}>
                              {c.nombre} <span className={styles.catCount}>{c.count}</span>
                            </button>
                            {c.subs.length > 0 && (
                              <button
                                type="button"
                                className={styles.mobileCatAbrir}
                                onClick={() => setCatAbierta((v) => (v === c.id ? null : c.id))}
                                aria-expanded={abierta}
                                aria-label={`${abierta ? 'Ocultar' : 'Ver'} las subcategorías de ${c.nombre}`}
                              >
                                <span className={`${styles.navArrow} ${abierta ? styles.navArrowOpen : ''}`}>▾</span>
                              </button>
                            )}
                          </div>
                          {abierta && (
                            <div className={styles.mobileSubs}>
                              <button type="button" className={styles.mobileSub} onClick={() => irAFiltro('cat', c.id)}>
                                <strong>Todo {c.nombre}</strong>
                              </button>
                              {c.subs.map((s) => (
                                <button key={s.id} type="button" className={styles.mobileSub} onClick={() => irASub(c.id, s.id)}>
                                  {s.nombre} <span className={styles.catCount}>{s.count}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className={styles.mobileAccordion}>
                <button
                  type="button"
                  className={styles.mobileAccordionToggle}
                  onClick={() => setAccordion((v) => (v === 'marcas' ? null : 'marcas'))}
                  aria-expanded={accordion === 'marcas'}
                >
                  <IconoMenu nombre="marcas" />Marcas <span className={`${styles.navArrow} ${accordion === 'marcas' ? styles.navArrowOpen : ''}`}>▾</span>
                </button>
                {accordion === 'marcas' && (
                  <div className={`${styles.mobileAccordionContent} ${styles.mobileCats}`}>
                    <input
                      type="text"
                      placeholder="Buscar marca..."
                      value={filtroMarca}
                      onChange={(e) => setFiltroMarca(e.target.value)}
                      className={styles.mobileBrandsSearch}
                      aria-label="Buscar marca"
                    />
                    {marcasPorLetra.length === 0 && <p className={styles.megaMenuVacio}>No encontramos marcas con ese nombre.</p>}
                    {/* Igual que Categorías: la letra como título y las marcas debajo, con cuántos productos tiene cada una. */}
                    {marcasPorLetra.map(({ letra, marcas }) => (
                      <div key={letra} className={styles.mobileGrupo}>
                        <div className={styles.mobileLetra}>{letra}</div>
                        {marcas.map((m) => (
                          <button key={m.id} type="button" className={styles.mobileSub} onClick={() => irAFiltro('marca', m.id)}>
                            {m.nombre} <span className={styles.catCount}>{m.count}</span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.mobileAccordion}>
                <button
                  type="button"
                  className={styles.mobileAccordionToggle}
                  onClick={() => setAccordion((v) => (v === 'etiquetas' ? null : 'etiquetas'))}
                  aria-expanded={accordion === 'etiquetas'}
                >
                  <IconoMenu nombre="etiquetas" />Etiquetas <span className={`${styles.navArrow} ${accordion === 'etiquetas' ? styles.navArrowOpen : ''}`}>▾</span>
                </button>
                {accordion === 'etiquetas' && (
                  <div className={`${styles.mobileAccordionContent} ${styles.mobileCats}`}>
                    {(catalogo?.etiquetas ?? []).length > 8 && (
                      <input
                        type="text"
                        placeholder="Buscar etiqueta..."
                        value={filtroEtiqueta}
                        onChange={(e) => setFiltroEtiqueta(e.target.value)}
                        className={styles.mobileBrandsSearch}
                        aria-label="Buscar etiqueta"
                      />
                    )}
                    {etiquetasFiltradas.length === 0 && <p className={styles.megaMenuVacio}>No encontramos etiquetas con ese nombre.</p>}
                    {etiquetasFiltradas.map((t) => (
                      <button key={t.id} type="button" className={styles.mobileSub} onClick={() => irAFiltro('tag', t.id)}>
                        {t.nombre} <span className={styles.catCount}>{t.count}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* NutriOfertas y NutriRescate, al final y como tarjetas destacadas (25/10/2026, pedido del dueño). */}
              {(conNutriOfertas || conRescate) && (
                <div className={styles.mDestacados}>
                  {conNutriOfertas && (
                    <Link href={URL_NUTRIOFERTAS} className={`${styles.mDestacado} ${styles.mOfertas}`} onClick={() => setMenuAbierto(false)}>
                      <span className={styles.mDestacadoEmoji} aria-hidden>🔥</span>
                      <span className={styles.mDestacadoTexto}><strong>{NUTRIOFERTAS}</strong><small>Precios especiales</small></span>
                    </Link>
                  )}
                  {conRescate && (
                    <Link href={URL_NUTRIRESCATE} className={`${styles.mDestacado} ${styles.mRescate}`} onClick={() => setMenuAbierto(false)}>
                      <span className={styles.mDestacadoEmoji} aria-hidden>⏳</span>
                      <span className={styles.mDestacadoTexto}><strong>{NUTRIRESCATE}</strong><small>Por vencer, más baratos</small></span>
                    </Link>
                  )}
                </div>
              )}

              {!minorista && (
                <button type="button" className={styles.mobileInfoBtn} onClick={() => { setMenuAbierto(false); abrirInfoCompra(); }}>
                  <span aria-hidden>ⓘ</span> Info de compra
                </button>
              )}
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
