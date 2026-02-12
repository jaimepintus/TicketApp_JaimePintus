export const isValidUsername = (value) => typeof value === 'string' && /^[a-zA-Z0-9_.-]{3,40}$/.test(value);
export const isValidPassword = (value) => typeof value === 'string' && value.length >= 10 && value.length <= 128;
export const isValidTicketTitle = (value) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 120;
export const isValidTicketDescription = (value) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 2000;
export const isNumericId = (value) => Number.isInteger(Number(value)) && Number(value) > 0;
export const isValidStatus = (value) => ['OPEN', 'IN_PROGRESS', 'CLOSED'].includes(value);
