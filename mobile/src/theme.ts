/** Colores tomados de las variables del Figma (colección GastoIA/Colores). */
export const colors = {
  fondo: '#F6F3FA',
  tarjeta: '#FFFFFF',
  texto: '#3A2459',
  textoSecundario: '#6F6A82',
  borde: '#E6E0EF',
  bordeFuerte: '#CFC6DF',
  acento: '#246B55',
  acentoTexto: '#FFFFFF',
  acentoTenue: '#E3F1EA',
  ingreso: '#246B55',
  campoBorde: '#9A8FB0',
  alertaFondo: '#FFF4DB',
  alertaTexto: '#7A4E00',
  alertaBorde: '#E0A100',
  /** Acciones que no se pueden deshacer (eliminar). El Figma no define rojo: es el único añadido. */
  peligro: '#B3261E',
  peligroTenue: '#FBE9E7',
  hero1: '#246B55',
  hero2: '#2B7A62',
  hero3: '#1F5E4B',
  heroTextoSuave: '#D9FAF0',
  papel: '#F4F2EA',
  lavanda: '#E8DFF6',
  morado: '#7656A8',
  verdeSuave: '#A6C8B4',
  visor: '#050A08',
  pista: '#ECE6F4',
  menta: '#A6C8B4',
} as const;

/** Nombres de las fuentes Inter cargadas en el layout raíz. */
export const fonts = {
  medium: 'Inter_500Medium',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
} as const;

/** Color fijo por categoría, igual en Inicio y en Estadísticas. */
export function categoryColor(category: string | null | undefined): string {
  switch (category) {
    case 'Alimentación':
      return colors.acento;
    case 'Servicios básicos':
      return colors.morado;
    case 'Salud':
      return colors.menta;
    case 'Hogar':
      return colors.alertaBorde;
    case 'Transporte':
      return colors.hero3;
    case 'Educación':
      return colors.campoBorde;
    case 'Entretenimiento':
      return colors.bordeFuerte;
    default:
      return colors.textoSecundario;
  }
}
