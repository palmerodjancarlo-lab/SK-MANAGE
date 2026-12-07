import { Global, Module } from '@nestjs/common';
import { FilesService } from '../../common/files/files.service.js';
import { FilesController } from './files.controller.js';

@Global()
@Module({ controllers: [FilesController], providers: [FilesService], exports: [FilesService] })
export class FilesModule {}
