import { SetMetadata } from '@nestjs/common';
/** Metadata key for consent required by an endpoint. */
export const REQUIRES_CONSENT_KEY = 'accessloop:requires-consent';
/** Documents and exposes the consent gate associated with a route. */
export const RequiresConsent = (purpose: 'HEALTH_DATA_PROCESSING'): MethodDecorator => SetMetadata(REQUIRES_CONSENT_KEY, purpose);
