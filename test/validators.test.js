import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isNumericId,
  isValidPassword,
  isValidStatus,
  isValidTicketDescription,
  isValidTicketTitle,
  isValidUsername
} from '../src/utils/validators.js';

test('username validator', () => {
  assert.equal(isValidUsername('user_01'), true);
  assert.equal(isValidUsername('x'), false);
});

test('password validator', () => {
  assert.equal(isValidPassword('strongpass12'), true);
  assert.equal(isValidPassword('weak'), false);
});

test('ticket validator', () => {
  assert.equal(isValidTicketTitle('Titolo valido'), true);
  assert.equal(isValidTicketDescription('Desc valida'), true);
  assert.equal(isValidTicketTitle(''), false);
});

test('id and status validator', () => {
  assert.equal(isNumericId('10'), true);
  assert.equal(isNumericId('abc'), false);
  assert.equal(isValidStatus('OPEN'), true);
  assert.equal(isValidStatus('BAD'), false);
});
