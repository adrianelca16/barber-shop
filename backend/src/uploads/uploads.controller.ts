import {
  BadRequestException,
  Controller,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UploadedImageFile, UploadsService } from './uploads.service';

const imageMulterOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req: any, file: any, cb: any) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(
        new BadRequestException('Solo se permiten imágenes (JPG, PNG, WEBP)'),
        false,
      );
    }
    cb(null, true);
  },
};

@Controller('uploads')
export class UploadsController {
  constructor(private uploadsService: UploadsService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.BARBER)
  @Post('image')
  @UseInterceptors(FileInterceptor('file', imageMulterOptions))
  uploadImage(@UploadedFile() file: UploadedImageFile, @Req() req: any) {
    if (!file) {
      throw new BadRequestException('Debes seleccionar una imagen para subir');
    }
    return this.uploadsService.saveImage(file, 'images', req);
  }

  @Post('payment-proof')
  @UseInterceptors(FileInterceptor('file', imageMulterOptions))
  uploadPaymentProof(@UploadedFile() file: UploadedImageFile, @Req() req: any) {
    if (!file) {
      throw new BadRequestException('Debes seleccionar una imagen del comprobante');
    }
    return this.uploadsService.saveImage(file, 'proofs', req);
  }
}
