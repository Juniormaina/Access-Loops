import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';

const databaseUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('Set DIRECT_URL or DATABASE_URL before running the demo seed.');
}

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
  throw new Error('Demo seed is disabled in production. Set ALLOW_DEMO_SEED=true to override (not recommended).');
}

// The demo seed runs as the owner role (DIRECT_URL) so it can insert the
// baseline tenant data that the restricted app role is not allowed to write.
const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

const DEMO_PASSWORD = 'AccessLoop123!';
const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id });

const users = [
  { id: '11111111-1111-4111-8111-111111111111', email: 'admin@accessloop.local', fullName: 'Platform Admin', platformRole: 'ADMIN' },
  { id: '22222222-2222-4222-8222-222222222222', email: 'orgadmin@accessloop.local', fullName: 'Org Admin', platformRole: 'USER' },
  { id: '33333333-3333-4333-8333-333333333333', email: 'staff@accessloop.local', fullName: 'Org Staff', platformRole: 'USER' },
  { id: '44444444-4444-4444-8444-444444444444', email: 'beneficiary@accessloop.local', fullName: 'Beneficiary User', platformRole: 'USER' },
  { id: '44444444-4444-4444-8444-444444444445', email: 'beneficiary2@accessloop.local', fullName: 'Kevin Mwangi', platformRole: 'USER' },
  { id: '44444444-4444-4444-8444-444444444446', email: 'beneficiary3@accessloop.local', fullName: 'Fatuma Ali', platformRole: 'USER' },
];

const U = {
  admin: '11111111-1111-4111-8111-111111111111',
  orgAdmin: '22222222-2222-4222-8222-222222222222',
  staff: '33333333-3333-4333-8333-333333333333',
  amina: '44444444-4444-4444-8444-444444444444',
  kevin: '44444444-4444-4444-8444-444444444445',
  fatuma: '44444444-4444-4444-8444-444444444446',
};
const uid = (prefix, n) => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const organisation = {
  id: '55555555-5555-4555-8555-555555555555',
  name: 'Community Health Support',
  type: 'NGO',
  countryCode: 'NG',
  registrationNumber: 'NG-DEMO-001',
  verificationStatus: 'VERIFIED',
  verifiedAt: new Date(),
};

// Two more organisations so the beneficiary directory spans several providers
// and the platform admin has an organisation waiting for verification.
const otherOrganisations = [
  { id: '55555555-5555-4555-8555-555555555556', name: 'Kigali Mobility Hospital', type: 'HOSPITAL', countryCode: 'RW', registrationNumber: 'RW-DEMO-002', verificationStatus: 'VERIFIED', verifiedAt: new Date() },
  { id: '55555555-5555-4555-8555-555555555557', name: 'Kampala Disability Aid', type: 'NGO', countryCode: 'UG', registrationNumber: 'UG-DEMO-003', verificationStatus: 'PENDING', verifiedAt: null },
];
const KIGALI = otherOrganisations[0].id;

const memberships = [
  { userId: '22222222-2222-4222-8222-222222222222', organisationId: organisation.id, role: 'ORG_ADMIN' },
  { userId: '33333333-3333-4333-8333-333333333333', organisationId: organisation.id, role: 'ORG_STAFF' },
];

const categoryNames = ['Mobility', 'Hearing Support', 'Visual Support'];

const devices = [
  { id: '66666666-6666-4666-8666-666666666661', assetTag: 'DEMO-WC-001', name: 'Manual Wheelchair', description: 'A standard manual wheelchair designed to support everyday mobility and independent movement.', conditionGrade: 'EXCELLENT', categoryName: 'Mobility' },
  { id: '66666666-6666-4666-8666-666666666662', assetTag: 'DEMO-CR-002', name: 'Walking Crutches', description: 'Adjustable walking crutches designed to provide additional support during movement.', conditionGrade: 'GOOD', categoryName: 'Mobility' },
  { id: '66666666-6666-4666-8666-666666666663', assetTag: 'DEMO-HA-003', name: 'Digital Hearing Aid', description: 'A compact hearing support device designed to assist people with hearing difficulties.', conditionGrade: 'EXCELLENT', categoryName: 'Hearing Support' },
  { id: '66666666-6666-4666-8666-666666666664', assetTag: 'DEMO-CN-004', name: 'White Mobility Cane', description: 'A lightweight mobility cane designed to support orientation and safer movement.', conditionGrade: 'FAIR', categoryName: 'Visual Support' },
  // More stock for the primary organisation, covering every stage of the loan lifecycle.
  { id: uid('66666666', 5), assetTag: 'DEMO-WC-005', name: 'Child Manual Wheelchair', description: 'A lightweight paediatric wheelchair with adjustable footplates.', conditionGrade: 'GOOD', categoryName: 'Mobility', status: 'ON_LOAN' },
  { id: uid('66666666', 6), assetTag: 'DEMO-WC-006', name: 'Folding Wheelchair (Adult)', description: 'A folding steel-frame wheelchair that fits in a car boot.', conditionGrade: 'GOOD', categoryName: 'Mobility', status: 'ON_LOAN' },
  { id: uid('66666666', 7), assetTag: 'DEMO-RW-007', name: 'Rollator Walker with Seat', description: 'A four-wheel walker with hand brakes and a padded seat for rest stops.', conditionGrade: 'GOOD', categoryName: 'Mobility', status: 'RESERVED' },
  { id: uid('66666666', 8), assetTag: 'DEMO-WF-008', name: 'Walking Frame', description: 'A fixed walking frame for stability during recovery.', conditionGrade: 'FAIR', categoryName: 'Mobility', status: 'PENDING_INSPECTION' },
  { id: uid('66666666', 9), assetTag: 'DEMO-RW-009', name: 'Rollator Walker (Worn Brakes)', description: 'Awaiting a brake replacement before returning to stock.', conditionGrade: 'POOR', categoryName: 'Mobility', status: 'IN_REPAIR' },
  { id: uid('66666666', 10), assetTag: 'DEMO-TB-010', name: 'Patient Transfer Board', description: 'A smooth transfer board for moving between bed and chair.', conditionGrade: 'EXCELLENT', categoryName: 'Mobility' },
  { id: uid('66666666', 11), assetTag: 'DEMO-HA-011', name: 'Behind-the-Ear Hearing Aid', description: 'A rechargeable hearing aid with two ear moulds and a charger.', conditionGrade: 'GOOD', categoryName: 'Hearing Support' },
  { id: uid('66666666', 12), assetTag: 'DEMO-CN-012', name: 'Folding White Cane', description: 'A reflective folding cane for low-vision users.', conditionGrade: 'EXCELLENT', categoryName: 'Visual Support' },
  // Kigali Mobility Hospital stock, visible to every beneficiary in the directory.
  { id: uid('66666666', 21), assetTag: 'KMH-WC-001', name: 'Standard Wheelchair', description: 'A durable wheelchair suited to uneven surfaces.', conditionGrade: 'GOOD', categoryName: 'Mobility', organisationId: KIGALI },
  { id: uid('66666666', 22), assetTag: 'KMH-WK-002', name: 'Lightweight Walker', description: 'An adjustable-height aluminium walker.', conditionGrade: 'EXCELLENT', categoryName: 'Mobility', organisationId: KIGALI },
  { id: uid('66666666', 23), assetTag: 'KMH-CR-003', name: 'Elbow Crutches (Pair)', description: 'Padded forearm crutches with anti-slip tips.', conditionGrade: 'GOOD', categoryName: 'Mobility', organisationId: KIGALI },
  { id: uid('66666666', 24), assetTag: 'KMH-HA-004', name: 'Pocket Hearing Amplifier', description: 'A simple body-worn amplifier for conversation.', conditionGrade: 'FAIR', categoryName: 'Hearing Support', organisationId: KIGALI },
];

const dev = (n) => (n <= 4 ? `66666666-6666-4666-8666-66666666666${n}` : uid('66666666', n));
const d = (days) => new Date(Date.now() + days * 86_400_000);

// Workflow data: pending queue, active/overdue/scheduled/returned loans.
const requests = [
  // Pending: what the organisation sees in "Requests to decide".
  { id: uid('77777777', 1), userId: U.amina, deviceId: dev(1), status: 'PENDING', startsAt: d(1), dueAt: d(8), createdAt: d(-1) },
  { id: uid('77777777', 2), userId: U.kevin, deviceId: dev(2), status: 'PENDING', startsAt: d(2), dueAt: d(9), createdAt: d(-1) },
  { id: uid('77777777', 3), userId: U.fatuma, deviceId: dev(10), status: 'PENDING', startsAt: d(3), dueAt: d(10), createdAt: d(-0.5) },
  // Approved, loan ACTIVE (on schedule), device ON_LOAN.
  { id: uid('77777777', 4), userId: U.kevin, deviceId: dev(5), status: 'APPROVED', startsAt: d(-10), dueAt: d(4), createdAt: d(-12), decidedBy: U.orgAdmin, decidedAt: d(-11), reason: 'Need confirmed by the community health worker.' },
  // Approved, loan ACTIVE but overdue.
  { id: uid('77777777', 5), userId: U.fatuma, deviceId: dev(6), status: 'APPROVED', startsAt: d(-8), dueAt: d(-1), createdAt: d(-10), decidedBy: U.staff, decidedAt: d(-9), reason: 'Device available and borrower verified.' },
  // Approved, loan SCHEDULED, device RESERVED (handover pending).
  { id: uid('77777777', 6), userId: U.amina, deviceId: dev(7), status: 'APPROVED', startsAt: d(1), dueAt: d(8), createdAt: d(-3), decidedBy: U.orgAdmin, decidedAt: d(-2), reason: 'Approved for pickup this week.' },
  // Approved, loan RETURNED, device PENDING_INSPECTION.
  { id: uid('77777777', 7), userId: U.amina, deviceId: dev(8), status: 'APPROVED', startsAt: d(-14), dueAt: d(-3), createdAt: d(-16), decidedBy: U.orgAdmin, decidedAt: d(-15), reason: 'Recovery support after surgery.' },
  // Rejected, with a recorded reason.
  { id: uid('77777777', 8), userId: U.amina, deviceId: dev(4), status: 'REJECTED', startsAt: d(-5), dueAt: d(2), createdAt: d(-6), decidedBy: U.staff, decidedAt: d(-5), reason: 'Reserved for a school programme this month.' },
];

const loans = [
  { id: uid('88888888', 4), requestId: uid('77777777', 4), deviceId: dev(5), borrowerId: U.kevin, status: 'ACTIVE', startsAt: d(-10), dueAt: d(4), handedOverAt: d(-10) },
  { id: uid('88888888', 5), requestId: uid('77777777', 5), deviceId: dev(6), borrowerId: U.fatuma, status: 'ACTIVE', startsAt: d(-8), dueAt: d(-1), handedOverAt: d(-8) },
  { id: uid('88888888', 6), requestId: uid('77777777', 6), deviceId: dev(7), borrowerId: U.amina, status: 'SCHEDULED', startsAt: d(1), dueAt: d(8), handedOverAt: null },
  { id: uid('88888888', 7), requestId: uid('77777777', 7), deviceId: dev(8), borrowerId: U.amina, status: 'RETURNED', startsAt: d(-14), dueAt: d(-3), handedOverAt: d(-14), returnedAt: d(-4) },
];

const passChecklist = { structuralIntegrity: 'PASS', wheelsAndBrakes: 'PASS', cleanliness: 'PASS', accessories: 'PASS' };
// Inspections are immutable in SQL, so they are inserted once (skipDuplicates).
const inspections = [
  { id: uid('99999999', 1), deviceId: dev(1), loanId: null, inspectorId: U.staff, conditionGrade: 'EXCELLENT', sanitised: true, checklist: passChecklist, notes: 'Intake inspection: ready to lend.', createdAt: d(-40) },
  { id: uid('99999999', 2), deviceId: dev(9), loanId: null, inspectorId: U.staff, conditionGrade: 'POOR', sanitised: true, checklist: { ...passChecklist, wheelsAndBrakes: 'FAIL' }, notes: 'Brakes worn; sent for repair.', createdAt: d(-6) },
];

// Consent history for the beneficiaries (terms, privacy and health data).
const POLICY_VERSIONS = {
  TERMS_OF_SERVICE: process.env.TERMS_POLICY_VERSION ?? 'terms-v1',
  PRIVACY_NOTICE: process.env.PRIVACY_POLICY_VERSION ?? 'privacy-v1',
  HEALTH_DATA_PROCESSING: process.env.HEALTH_DATA_POLICY_VERSION ?? 'health-v1',
};

// Audit trail: platform chain (admin view) and organisation chain (org view).
// Rows go through the same INSERT the API uses; a database trigger sets the
// sequence and hashes, so the chain still verifies.
const platformAudit = [
  ['auth.register.success', 'user', U.amina, { eventType: 'auth.register.success' }, -60],
  ['consent.granted', 'consent_record', U.amina, { policyVersion: POLICY_VERSIONS.TERMS_OF_SERVICE, eventType: 'consent.granted' }, -60],
  ['organisation.created', 'organisation', KIGALI, { eventType: 'organisation.created', status: 'PENDING' }, -45],
  ['organisation.verification.changed', 'organisation', KIGALI, { fromStatus: 'PENDING', toStatus: 'VERIFIED', eventType: 'organisation.verification.changed' }, -44],
  ['organisation.created', 'organisation', otherOrganisations[1].id, { eventType: 'organisation.created', status: 'PENDING' }, -9],
  ['auth.login.success', 'user', U.admin, { eventType: 'auth.login.success' }, -1],
];
const orgAudit = [
  ['device.created', 'device', dev(1), { eventType: 'device.created', status: 'AVAILABLE' }, U.orgAdmin, -40],
  ['device.created', 'device', dev(5), { eventType: 'device.created', status: 'AVAILABLE' }, U.orgAdmin, -39],
  ['request.created', 'device_request', uid('77777777', 4), { eventType: 'request.created', status: 'PENDING' }, U.kevin, -12],
  ['request.approved', 'device_request', uid('77777777', 4), { fromStatus: 'PENDING', toStatus: 'APPROVED', eventType: 'request.approved' }, U.orgAdmin, -11],
  ['device.reserved', 'device', dev(5), { fromStatus: 'AVAILABLE', toStatus: 'RESERVED', eventType: 'device.reserved' }, U.orgAdmin, -11],
  ['loan.handed_over', 'loan', uid('88888888', 4), { fromStatus: 'SCHEDULED', toStatus: 'ACTIVE', eventType: 'loan.handed_over' }, U.staff, -10],
  ['request.created', 'device_request', uid('77777777', 7), { eventType: 'request.created', status: 'PENDING' }, U.amina, -16],
  ['request.approved', 'device_request', uid('77777777', 7), { fromStatus: 'PENDING', toStatus: 'APPROVED', eventType: 'request.approved' }, U.orgAdmin, -15],
  ['loan.returned', 'loan', uid('88888888', 7), { fromStatus: 'ACTIVE', toStatus: 'RETURNED', eventType: 'loan.returned' }, U.staff, -4],
  ['request.rejected', 'device_request', uid('77777777', 8), { fromStatus: 'PENDING', toStatus: 'REJECTED', eventType: 'request.rejected' }, U.staff, -5],
  ['request.created', 'device_request', uid('77777777', 1), { eventType: 'request.created', status: 'PENDING' }, U.amina, -1],
  ['request.created', 'device_request', uid('77777777', 2), { eventType: 'request.created', status: 'PENDING' }, U.kevin, -1],
];

try {
  for (const user of users) {
    await prisma.user.upsert({
      where: { id: user.id },
      create: user,
      update: { email: user.email, fullName: user.fullName, platformRole: user.platformRole, deletedAt: null },
    });
    await prisma.userCredential.upsert({
      where: { userId: user.id },
      create: { userId: user.id, passwordHash },
      update: { passwordHash, failedLoginCount: 0, lockedUntil: null },
    });
  }

  await prisma.organisation.upsert({
    where: { id: organisation.id },
    create: organisation,
    update: { ...organisation, deletedAt: null },
  });

  for (const other of otherOrganisations) {
    await prisma.organisation.upsert({
      where: { id: other.id },
      create: other,
      update: { ...other, deletedAt: null },
    });
  }

  for (const membership of memberships) {
    await prisma.organisationMember.upsert({
      where: {
        userId_organisationId: {
          userId: membership.userId,
          organisationId: membership.organisationId,
        },
      },
      create: membership,
      update: { role: membership.role },
    });
  }

  const categories = {};
  for (const name of categoryNames) {
    categories[name] = await prisma.deviceCategory.upsert({
      where: { name },
      create: { name, description: `${name} assistive devices.`, isActive: true },
      update: { isActive: true },
    });
  }

  for (const device of devices) {
    const { categoryName, organisationId, status, ...rest } = device;
    const data = {
      ...rest,
      organisationId: organisationId ?? organisation.id,
      categoryId: categories[categoryName].id,
      status: status ?? 'AVAILABLE',
    };
    await prisma.assistiveDevice.upsert({
      where: { id: device.id },
      create: data,
      update: { ...data, deletedAt: null },
    });
  }

  for (const r of requests) {
    const device = devices.find((x) => x.id === r.deviceId);
    const data = {
      userId: r.userId,
      deviceId: r.deviceId,
      organisationId: device?.organisationId ?? organisation.id,
      status: r.status,
      requestedStartsAt: r.startsAt,
      requestedDueAt: r.dueAt,
      decidedById: r.decidedBy ?? null,
      decidedAt: r.decidedAt ?? null,
      decisionReason: r.reason ?? null,
      createdAt: r.createdAt,
    };
    await prisma.deviceRequest.upsert({ where: { id: r.id }, create: { id: r.id, ...data }, update: data });
  }

  for (const l of loans) {
    const request = requests.find((r) => r.id === l.requestId);
    const device = devices.find((x) => x.id === l.deviceId);
    const data = {
      requestId: l.requestId,
      deviceId: l.deviceId,
      organisationId: device?.organisationId ?? organisation.id,
      borrowerId: l.borrowerId,
      status: l.status,
      startsAt: l.startsAt,
      dueAt: l.dueAt,
      handedOverAt: l.handedOverAt ?? null,
      returnedAt: l.returnedAt ?? null,
      createdAt: request?.decidedAt ?? l.startsAt,
    };
    await prisma.loan.upsert({ where: { id: l.id }, create: { id: l.id, ...data }, update: data });
  }

  await prisma.deviceInspection.createMany({
    skipDuplicates: true,
    data: inspections.map((i) => ({ ...i, organisationId: organisation.id })),
  });

  const beneficiaryIds = [U.amina, U.kevin, U.fatuma];
  for (const userId of beneficiaryIds) {
    for (const [purpose, policyVersion] of Object.entries(POLICY_VERSIONS)) {
      const existing = await prisma.consentRecord.findFirst({ where: { userId, purpose, withdrawnAt: null } });
      if (!existing) {
        await prisma.consentRecord.create({ data: { userId, purpose, policyVersion, grantedAt: d(-30) } });
      }
    }
  }

  // Audit history is append-only, so it is written once per database.
  const seeded = await prisma.$queryRaw`SELECT 1 AS found FROM audit_logs WHERE request_id LIKE 'seed-demo-%' LIMIT 1`;
  if (seeded.length === 0) {
    let n = 0;
    const insert = (chainKey, organisationId, actorUserId, action, entityType, entityId, metadata, days) =>
      prisma.$executeRaw`
        INSERT INTO audit_logs (chain_key, organisation_id, actor_user_id, action, entity_type, entity_id, request_id, metadata, created_at)
        VALUES (${chainKey}, ${organisationId}::uuid, ${actorUserId}::uuid, ${action}, ${entityType}, ${entityId},
                ${`seed-demo-${++n}`}, ${JSON.stringify(metadata)}::jsonb, ${d(days)}::timestamptz)`;
    for (const [action, entityType, entityId, metadata, days] of [...platformAudit].sort((a, b) => a.at(-1) - b.at(-1))) {
      await insert('platform', null, entityType === 'user' ? entityId : U.admin, action, entityType, entityId, metadata, days);
    }
    for (const [action, entityType, entityId, metadata, actor, days] of [...orgAudit].sort((a, b) => a.at(-1) - b.at(-1))) {
      await insert(organisation.id, organisation.id, actor, action, entityType, entityId, metadata, days);
    }
  }

  console.info('Demo seed complete.');
  console.info(`  Login password for all demo users: ${DEMO_PASSWORD}`);
  console.info('  Users:');
  for (const user of users) console.info(`    - ${user.email} (${user.platformRole})`);
  console.info(`  Organisation: ${organisation.name} (${organisation.id})`);
  console.info(`  Devices: ${devices.length}  Requests: ${requests.length}  Loans: ${loans.length}`);
  console.info(`  Extra organisations: ${otherOrganisations.map((o) => o.name).join(', ')}`);
} finally {
  await prisma.$disconnect();
}