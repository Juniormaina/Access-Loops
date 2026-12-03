import { SetMetadata } from '@nestjs/common';
/** Metadata key for sensitive reads that require an audit record. */
export const AUDIT_READ_KEY = 'accessloop:audit-read';
/** Marks an endpoint whose read action must be recorded without its response body. */
export const AuditRead = (action: string): MethodDecorator => SetMetadata(AUDIT_READ_KEY, action);
