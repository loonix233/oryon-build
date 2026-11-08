/**
 * Magic numbers propios de Oryon.
 *
 * MetaTrader identifica las órdenes por `magic`; así Oryon solo toca sus
 * posiciones y nunca las que el usuario abrió a mano.
 */
export const MIRROR_MAGIC = 770001;
export const TELEGRAM_MAGIC = 770002;
