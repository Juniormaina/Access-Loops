# Pipes

`ValidationPipe` is registered globally in `main.ts`. Parse route UUIDs with Nest's `ParseUUIDPipe`, for example `@Param('id', new ParseUUIDPipe({ version: '4' })) id: string`; never rely on database casts to validate route identifiers.
