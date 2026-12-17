export const escapar = (valor = '') => String(valor).replace(/[&<>'"]/g, (c) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  "'": '&#39;',
  '"': '&quot;',
}[c]));

export const fecha = (valor) => new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(valor));
