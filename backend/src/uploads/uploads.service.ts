import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import * as fs from 'fs';
import { extname, join } from 'path';

export interface UploadedImageFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  private readonly useCloudinary: boolean;
  private readonly uploadsDir = join(process.cwd(), 'uploads');

  constructor() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    this.useCloudinary = !!(cloudName && apiKey && apiSecret);

    if (this.useCloudinary) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
      this.logger.log('Uploads configured with Cloudinary persistent storage');
    } else {
      if (!fs.existsSync(this.uploadsDir)) {
        fs.mkdirSync(this.uploadsDir, { recursive: true });
      }
      this.logger.log('Uploads configured with local disk storage (dev mode)');
    }
  }

  async saveImage(
    file: UploadedImageFile,
    folder: 'images' | 'proofs',
    req: any,
  ): Promise<{ url: string; path: string; filename: string; storage: string }> {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = extname(file.originalname || '').toLowerCase() || '.jpg';
    const prefix = folder === 'proofs' ? 'proof' : 'img';
    const filename = `${prefix}-${unique}${ext}`;

    if (this.useCloudinary) {
      const result = await new Promise<any>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: `barber-studio/${folder}`,
            resource_type: 'image',
            public_id: `${prefix}-${unique}`,
          },
          (error, uploadResult) => {
            if (error) return reject(error);
            resolve(uploadResult);
          },
        );
        stream.end(file.buffer);
      });

      return {
        url: result.secure_url,
        path: result.public_id,
        filename,
        storage: 'cloudinary',
      };
    }

    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
    const targetPath = join(this.uploadsDir, filename);
    fs.writeFileSync(targetPath, file.buffer);

    const host = req.get('host');
    const protocol = req.protocol || 'http';
    const path = `/uploads/${filename}`;

    return {
      url: `${protocol}://${host}${path}`,
      path,
      filename,
      storage: 'local',
    };
  }
}
