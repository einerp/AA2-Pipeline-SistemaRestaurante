import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigurado = Boolean(url && anonKey);
export const supabase = supabaseConfigurado
  ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

function tablaFaltante(error) {
  if (!error) return false;
  const texto = `${error.code || ''} ${error.message || ''}`;
  return texto.includes('PGRST205') || texto.includes('42P01') || texto.includes('does not exist') || texto.includes('Could not find the table');
}

export async function cargarDatos() {
  const [categorias, productos, facturas, mesas, clientes, meseros, comisionesReglas, comisiones, comandas, movimientos] = await Promise.all([
    supabase.from('ml_categorias').select('*').order('nombre'),
    supabase.from('ml_productos').select('*, categorias:ml_categorias(nombre)').order('nombre'),
    supabase.from('ml_facturas').select('*, detalle_factura:ml_detalle_factura(*)').order('creado_en', { ascending: false }).limit(100),
    supabase.from('ml_mesas').select('*').order('nombre'),
    supabase.from('ml_clientes').select('*').order('nombre'),
    supabase.from('ml_meseros').select('*').order('nombre'),
    supabase.from('ml_comisiones_reglas').select('*').order('creado_en', { ascending: false }),
    supabase.from('ml_comisiones').select('*').order('creado_en', { ascending: false }).limit(150),
    supabase.from('ml_comandas').select('*, detalle_comanda:ml_detalle_comanda(*)').order('creado_en', { ascending: false }).limit(100),
    supabase.from('ml_movimientos_contables').select('*').order('fecha', { ascending: false }).limit(150),
  ]);
  const errorBase = categorias.error || productos.error || facturas.error;
  if (errorBase) {
    if (tablaFaltante(errorBase)) {
      return {
        categorias: [],
        productos: [],
        facturas: [],
        mesas: [],
        clientes: [],
        meseros: [],
        comisionesReglas: [],
        comisiones: [],
        comandas: [],
        movimientos: [],
        sqlPendiente: true,
      };
    }
    throw errorBase;
  }

  const opcionales = [mesas, clientes, meseros, comisionesReglas, comisiones, comandas, movimientos];
  const errorOpcional = opcionales.map((r) => r.error).find((err) => err && !tablaFaltante(err));
  if (errorOpcional) throw errorOpcional;

  const sqlPendiente = opcionales.some((r) => tablaFaltante(r.error));
  return {
    categorias: categorias.data || [],
    productos: productos.data || [],
    facturas: facturas.data || [],
    mesas: mesas.error ? [] : (mesas.data || []),
    clientes: clientes.error ? [] : (clientes.data || []),
    meseros: meseros.error ? [] : (meseros.data || []),
    comisionesReglas: comisionesReglas.error ? [] : (comisionesReglas.data || []),
    comisiones: comisiones.error ? [] : (comisiones.data || []),
    comandas: comandas.error ? [] : (comandas.data || []),
    movimientos: movimientos.error ? [] : (movimientos.data || []),
    sqlPendiente,
  };
}

export function suscribirTiempoReal(onCambio) {
  if (!supabase || typeof onCambio !== 'function') return () => {};
  const canal = supabase
    .channel('mesa-lista-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ml_categorias' }, onCambio)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ml_productos' }, onCambio)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ml_comandas' }, onCambio)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ml_detalle_comanda' }, onCambio)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'ml_mesas' }, onCambio)
    .subscribe();
  return () => {
    supabase.removeChannel(canal);
  };
}
