import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** Read-only query operations for seed-managed device categories. */
@Injectable()
export class CategoriesRepository {
  /** Lists active categories and never exposes inactive seed rows. */
  listActive(tx: Prisma.TransactionClient) {
    return tx.deviceCategory.findMany({
      where: { isActive: true },
      select: { id: true, name: true, description: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
}
