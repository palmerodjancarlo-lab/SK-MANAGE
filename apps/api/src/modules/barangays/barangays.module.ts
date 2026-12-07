import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { ListsService } from './lists.service.js';
import { LocationsController } from './locations.controller.js';
import { OnboardingController } from './onboarding.controller.js';
import { OnboardingService } from './onboarding.service.js';
import { SealsService } from './seals.service.js';
import { SettingsService } from './settings.service.js';
import { SetupService } from './setup.service.js';
import { WorkspaceController } from './workspace.controller.js';
import { WorkspacesController } from './workspaces.controller.js';
import { WorkspacesService } from './workspaces.service.js';

/** Workspaces, PSGC locations, onboarding, settings, seals, lists and the setup wizard. */
@Module({
  imports: [UsersModule],
  controllers: [
    LocationsController,
    OnboardingController,
    WorkspaceController,
    WorkspacesController,
  ],
  providers: [
    OnboardingService,
    WorkspacesService,
    SettingsService,
    SealsService,
    ListsService,
    SetupService,
  ],
})
export class BarangaysModule {}
