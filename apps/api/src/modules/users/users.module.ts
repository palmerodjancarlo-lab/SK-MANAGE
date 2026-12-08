import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { InvitesService } from './invites.service.js';
import { SeatsService } from './seats.service.js';
import { SystemAccountsController } from './system-accounts.controller.js';
import { SystemInvitesController } from './system-invites.controller.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [AuthModule],
  controllers: [UsersController, SystemInvitesController, SystemAccountsController],
  providers: [UsersService, InvitesService, SeatsService],
  exports: [InvitesService, SeatsService],
})
export class UsersModule {}
