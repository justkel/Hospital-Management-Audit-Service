import { Test, TestingModule } from '@nestjs/testing';
import { AuditResolver } from './audit.resolver';
import { AuditService } from './audit.service';
import { GqlJwtAuthGuardWithPV } from 'src/common/guards/gql-auth-with-pv.guard';
import { GqlJwtAuthGuard, RolesGuard } from '@justkel/shared';

describe('AuditResolver', () => {
  let resolver: AuditResolver;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditResolver,
        { provide: AuditService, useValue: {} },
      ],
    })
      .overrideGuard(GqlJwtAuthGuardWithPV)
      .useValue({ canActivate: jest.fn() })
      .overrideGuard(GqlJwtAuthGuard)
      .useValue({ canActivate: jest.fn() })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn() })
      .compile();

    resolver = module.get<AuditResolver>(AuditResolver);
  });

  it('should be defined', () => {
    expect(resolver).toBeDefined();
  });
});
