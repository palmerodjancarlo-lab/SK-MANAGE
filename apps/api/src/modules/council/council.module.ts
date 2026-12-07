import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { CommitteesService } from './committees.service.js';
import { CouncilController } from './council.controller.js';
import { CouncilService } from './council.service.js';

/** Council terms, officials, the handover and committees. */
@Module({
  imports: [AuthModule, UsersModule],
  controllers: [CouncilController],
  providers: [CouncilService, CommitteesService],
})
export class CouncilModule {}
