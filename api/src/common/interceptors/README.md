# Interceptors

Shared interceptors live here when they add cross-cutting behavior. Response allow-listing uses `@Expose()` DTOs through `ClassSerializerInterceptor`; `BigIntJsonInterceptor` only makes values JSON-safe.
