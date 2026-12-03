import {
  registerDecorator,
  ValidatorConstraint,
  type ValidationOptions,
  type ValidatorConstraintInterface,
} from 'class-validator';
import * as isoCountries from 'i18n-iso-countries';

/** Checks an uppercase ISO 3166-1 alpha-2 country code. */
export function isIsoAlpha2CountryCode(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Z]{2}$/.test(value) &&
    value !== 'XK' &&
    isoCountries.alpha2ToAlpha3(value) !== undefined
  );
}

/** class-validator constraint for an assigned ISO 3166-1 alpha-2 code. */
@ValidatorConstraint({ name: 'isIsoAlpha2CountryCode', async: false })
export class IsIsoAlpha2CountryCodeConstraint
  implements ValidatorConstraintInterface
{
  /** Returns true only for an assigned alpha-2 country code. */
  validate(value: unknown): boolean {
    return isIsoAlpha2CountryCode(value);
  }

  /** Gives a concise validation message without echoing request data. */
  defaultMessage(): string {
    return 'countryCode must be an assigned ISO 3166-1 alpha-2 code';
  }
}

/** Decorates DTO fields that must use ISO 3166-1 alpha-2. */
export function IsIsoAlpha2CountryCode(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyName) => {
    registerDecorator({
      target: target.constructor,
      propertyName: propertyName.toString(),
      options,
      validator: IsIsoAlpha2CountryCodeConstraint,
    });
  };
}
