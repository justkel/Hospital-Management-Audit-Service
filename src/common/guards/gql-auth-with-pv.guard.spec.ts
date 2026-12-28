import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test, TestingModule } from '@nestjs/testing';
import { GqlJwtAuthGuard, StaffStatus, UserRole } from '@justkel/shared';
import { AuthClient } from '../../sdk/auth.client';
import { StaffClient } from '../../sdk/staff.client';
import { TokenBlacklistService } from '../../services/token-blacklist.service';
import { GqlJwtAuthGuardWithPV } from './gql-auth-with-pv.guard';

describe('GqlJwtAuthGuardWithPV', () => {
  let guard: GqlJwtAuthGuardWithPV;
  let staffClient: jest.Mocked<
    Pick<StaffClient, 'getGuestAccessStatus' | 'getEffectiveStaffRoles'>
  >;

  beforeEach(async () => {
    staffClient = {
      getGuestAccessStatus: jest.fn().mockResolvedValue({ valid: true }),
      getEffectiveStaffRoles: jest
        .fn()
        .mockResolvedValue([UserRole.ADMIN]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GqlJwtAuthGuardWithPV,
        {
          provide: GqlJwtAuthGuard,
          useValue: { canActivate: jest.fn().mockResolvedValue(true) },
        },
        {
          provide: AuthClient,
          useValue: {
            getStaffById: jest.fn().mockResolvedValue({
              roles: [UserRole.GUEST],
              passwordVersion: 2,
              status: StaffStatus.ACTIVE,
            }),
          },
        },
        { provide: StaffClient, useValue: staffClient },
        {
          provide: TokenBlacklistService,
          useValue: { isBlacklisted: jest.fn().mockResolvedValue(false) },
        },
        { provide: 'HOSPITAL_MAIN_SERVICE', useValue: { emit: jest.fn() } },
      ],
    }).compile();

    guard = module.get<GqlJwtAuthGuardWithPV>(GqlJwtAuthGuardWithPV);
  });

  it('uses main-service effective roles for guests after validating guest access', async () => {
    const req = {
      user: {
        sub: 'guest-id',
        org: 'demo-org',
        pv: 2,
        roles: [UserRole.GUEST],
      },
    };
    const context = new ExecutionContextHost([null, {}, { req }, null]);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(staffClient.getGuestAccessStatus).toHaveBeenCalledWith('guest-id');
    expect(staffClient.getEffectiveStaffRoles).toHaveBeenCalledWith('guest-id');
    expect(req.user.roles).toEqual([UserRole.ADMIN]);
  });

  it('returns a specific denial when guest access requires a DEMO organization', async () => {
    staffClient.getGuestAccessStatus.mockResolvedValue({
      valid: false,
      reasonCode: 'GUEST_DEMO_ORG_REQUIRED',
    });

    const req = {
      user: {
        sub: 'guest-id',
        org: 'standard-org',
        pv: 2,
        roles: [UserRole.GUEST],
      },
    };
    const context = new ExecutionContextHost([null, {}, { req }, null]);

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      message: 'Guest access is only available to DEMO organizations.',
      extensions: { code: 'GUEST_DEMO_ORG_REQUIRED' },
    });
    expect(staffClient.getEffectiveStaffRoles).not.toHaveBeenCalled();
  });
});
