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
];

const organisation = {
  id: '55555555-5555-4555-8555-555555555555',
  name: 'Community Health Support',
  type: 'NGO',
  countryCode: 'NG',
  registrationNumber: 'NG-DEMO-001',
  verificationStatus: 'VERIFIED',
  verifiedAt: new Date(),
};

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
    const { categoryName, ...rest } = device;
    const data = {
      ...rest,
      organisationId: organisation.id,
      categoryId: categories[categoryName].id,
      status: 'AVAILABLE',
    };
    await prisma.assistiveDevice.upsert({
      where: { id: device.id },
      create: data,
      update: { ...data, deletedAt: null },
    });
  }

  console.info('Demo seed complete.');
  console.info(`  Login password for all demo users: ${DEMO_PASSWORD}`);
  console.info('  Users:');
  for (const user of users) console.info(`    - ${user.email} (${user.platformRole})`);
  console.info(`  Organisation: ${organisation.name} (${organisation.id})`);
  console.info(`  Devices: ${devices.length}`);
} finally {
  await prisma.$disconnect();
}