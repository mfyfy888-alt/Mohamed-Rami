/**
 * Security Rules Specification Verification Tests (Phase 0 TDD)
 * Documents the expected allow/deny matrix for all 12 adversarial payloads.
 * Run with @firebase/rules-unit-testing against the Firebase Local Emulator.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated create project', path: '/projects/p1', op: 'create', auth: null, expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unauthenticated update project', path: '/projects/al-atawla', op: 'update', auth: null, expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unauthenticated delete project', path: '/projects/al-atawla', op: 'delete', auth: null, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Public read draft project', path: '/projects/draft-one', op: 'get', auth: null, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Non-admin authenticated write', path: '/projects/hack', op: 'create', auth: { email: 'attacker@example.com', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unverified admin email spoof', path: '/projects/al-atawla', op: 'update', auth: { email: 'mfyfy888@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Self-assigned admin privilege', path: '/admins/attacker-uid', op: 'create', auth: { uid: 'attacker-uid', email: 'attacker@example.com', email_verified: true }, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Shadow ghost field injection', path: '/projects/p2', op: 'create', payloadExtra: { isVerified: true }, expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'ID poisoning invalid chars', path: '/projects/bad$id!', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Value poisoning invalid tech enum', path: '/projects/al-atawla', op: 'update', payloadPatch: { technologies: ['evil_script'] }, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Immutable createdAt mutation', path: '/projects/al-atawla', op: 'update', payloadPatch: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Settings delete or list', path: '/settings/site', op: 'delete', expected: 'PERMISSION_DENIED' },
] as const;
