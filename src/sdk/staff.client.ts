import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc } from '@nestjs/microservices';
import { UserRole } from '@justkel/shared';
import { firstValueFrom, Observable } from 'rxjs';

interface GuestAccessStatusResponse {
  valid: boolean;
  reasonCode: string;
  requestId?: string;
}

interface StaffService {
  GetGuestAccessStatus(
    data: { staffId: string },
  ): Observable<GuestAccessStatusResponse>;
  GetEffectiveStaffRoles(data: { staffId: string }): Observable<{
    roles: UserRole[];
  }>;
}

@Injectable()
export class StaffClient implements OnModuleInit {
  private staffService: StaffService;

  constructor(
    @Inject('STAFF_GRPC')
    private client: ClientGrpc,
  ) {}

  onModuleInit() {
    this.staffService = this.client.getService<StaffService>('StaffService');
  }

  async getGuestAccessStatus(staffId: string): Promise<GuestAccessStatusResponse> {
    return firstValueFrom(this.staffService.GetGuestAccessStatus({ staffId }));
  }

  async getEffectiveStaffRoles(staffId: string): Promise<UserRole[]> {
    const response = await firstValueFrom(
      this.staffService.GetEffectiveStaffRoles({ staffId }),
    );
    return response.roles;
  }
}