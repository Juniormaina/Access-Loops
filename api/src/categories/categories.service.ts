import { Injectable } from '@nestjs/common';
import { DbContextService } from '../prisma/db-context.service.js';
import { CategoriesRepository } from './categories.repository.js';

/** Read-only category catalogue use cases. */
@Injectable()
export class CategoriesService {
  constructor(private readonly contexts: DbContextService, private readonly repository: CategoriesRepository) {}
  /** Lists active, seed-managed categories. */
  list(principal: { userId: string; activeOrganisationId: string | null }) {
    return this.contexts.runAsUser(principal.userId, principal.activeOrganisationId ?? undefined, (tx) => this.repository.listActive(tx));
  }
}
