import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRequestDto, InspectionChecklistDto } from './requests.dto.js';

describe('workflow DTO allow-lists', () => {
  it('rejects platformRole mass assignment on request creation', async () => {
    const dto = plainToInstance(CreateRequestDto, {
      deviceId: '00000000-0000-4000-8000-000000000001',
      requestedStartsAt: '2030-01-01T00:00:00Z',
      requestedDueAt: '2030-01-02T00:00:00Z',
      platformRole: 'ADMIN',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((error) => error.property === 'platformRole')).toBe(
      true,
    );
  });
  it('requires an explicit timezone on request timestamps', async () => {
    const dto = plainToInstance(CreateRequestDto, {
      deviceId: '00000000-0000-4000-8000-000000000001',
      requestedStartsAt: '2030-01-01T00:00:00',
      requestedDueAt: '2030-01-02T00:00:00Z',
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'requestedStartsAt')).toBe(
      true,
    );
  });
  it('rejects unrecognized inspection checklist keys', async () => {
    const dto = plainToInstance(InspectionChecklistDto, {
      structuralIntegrity: 'PASS',
      wheelsAndBrakes: 'PASS',
      cleanliness: 'PASS',
      accessories: 'PASS',
      diagnosis: 'unexpected',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((error) => error.property === 'diagnosis')).toBe(true);
  });
});
import 'reflect-metadata';
