export const PALETTE = ['taupe', 'arcilla', 'salvia', 'bruma', 'arena', 'ciruela'];
export const PRIORITIES = ['baja', 'media', 'alta'];
export const PROJECT_STATUSES = ['activo', 'pausado', 'finalizado'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

export function cleanString(value, field, max = 200, required = false) {
  const text = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (required && !text) throw new ValidationError(`El campo "${field}" es obligatorio.`);
  if (text.length > max) throw new ValidationError(`"${field}" no puede superar ${max} caracteres.`);
  return text;
}

export function cleanOptionalText(value, max = 2000) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length > max) throw new ValidationError(`El texto no puede superar ${max} caracteres.`);
  return text;
}

export function validateEmail(value) {
  const email = cleanString(value, 'correo electrónico', 254, true).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new ValidationError('Introduce un correo electrónico válido.');
  return email;
}

export function validatePassword(value, field = 'contraseña') {
  if (typeof value !== 'string' || value.length < 8) {
    throw new ValidationError(`La ${field} debe tener al menos 8 caracteres.`);
  }
  if (value.length > 128) throw new ValidationError(`La ${field} es demasiado larga.`);
  return value;
}

export function validateName(value) {
  const name = cleanString(value, 'nombre', 80, true);
  if (name.length < 2) throw new ValidationError('El nombre debe tener al menos 2 caracteres.');
  return name;
}

export function validateDate(value, field = 'fecha') {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !DATE_RE.test(value)) {
    throw new ValidationError(`La ${field} debe tener el formato AAAA-MM-DD.`);
  }
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    throw new ValidationError(`La ${field} no es válida.`);
  }
  return value;
}

export function validateTime(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !TIME_RE.test(value)) {
    throw new ValidationError('La hora debe tener el formato HH:MM.');
  }
  return value;
}

export function validateColor(value) {
  const color = typeof value === 'string' ? value.trim() : 'taupe';
  if (!PALETTE.includes(color)) throw new ValidationError('Color no válido.');
  return color;
}

export function validatePriority(value) {
  const priority = typeof value === 'string' ? value.trim() : 'media';
  if (!PRIORITIES.includes(priority)) throw new ValidationError('Prioridad no válida.');
  return priority;
}

export function validateStatus(value) {
  const status = typeof value === 'string' ? value.trim() : 'activo';
  if (!PROJECT_STATUSES.includes(status)) throw new ValidationError('Estado no válido.');
  return status;
}

export function validateId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new ValidationError('Identificador no válido.');
  return id;
}

export function validateBoolean(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  return value === true || value === 1 || value === '1' || value === 'true';
}
