import { ClassSerializerInterceptor, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/** Uses explicit @Expose allow-lists on response DTOs. */
@Injectable()
export class ResponseSerializerInterceptor extends ClassSerializerInterceptor {
  /** Configures class-transformer to omit every non-exposed property. */
  constructor(reflector: Reflector) {
    super(reflector, {
      excludeExtraneousValues: true,
      enableImplicitConversion: false,
    });
  }
}
