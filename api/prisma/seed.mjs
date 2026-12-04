import { PrismaClient } from '@prisma/client';

const databaseUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('Set DIRECT_URL or DATABASE_URL before seeding categories.');
}

// Seeds use the direct database connection so the restricted app role remains
// read-only for global reference data such as device categories.
const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

const categories = [
  {
    name: 'Mobility',
    description: 'Mobility aids such as wheelchairs, walkers, and crutches.',
  },
  {
    name: 'Hearing Support',
    description: 'Assistive devices that support hearing and communication.',
  },
  {
    name: 'Visual Support',
    description: 'Assistive devices that support vision and navigation.',
  },
];

try {
  for (const category of categories) {
    await prisma.deviceCategory.upsert({
      where: { name: category.name },
      create: { ...category, isActive: true },
      update: { ...category, isActive: true },
    });
  }
  console.info(`Ensured ${categories.length} active device categories.`);
} finally {
  await prisma.$disconnect();
}
