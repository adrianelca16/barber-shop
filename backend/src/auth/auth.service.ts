import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { normalizePhone } from '../common/time.utils';
import { LoginDto, RegisterDto } from './dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Ya existe una cuenta con ese correo electrónico');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const phone = dto.phone?.trim() || null;

    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        phone,
        passwordHash,
        role: Role.CLIENT,
      },
    });

    await this.linkGuestAppointments(user.id, user.email, user.phone);

    return this.buildAuthResponse(user, null);
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { barber: { select: { id: true } } },
    });

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (user.role === Role.CLIENT) {
      await this.linkGuestAppointments(user.id, user.email, user.phone);
    }

    return this.buildAuthResponse(user, user.barber?.id || null);
  }

  private async linkGuestAppointments(
    userId: string,
    email: string,
    phone?: string | null,
  ) {
    const normalizedPhone = normalizePhone(phone);
    const guestAppointments = await this.prisma.appointment.findMany({
      where: {
        clientId: null,
        OR: [
          { clientEmail: { equals: email, mode: 'insensitive' } },
          ...(phone ? [{ clientPhone: { contains: normalizedPhone.slice(-10) } }] : []),
        ],
      },
      select: { id: true, clientEmail: true, clientPhone: true },
    });

    const idsToLink = guestAppointments
      .filter((apt) => {
        const emailMatch =
          apt.clientEmail && apt.clientEmail.toLowerCase() === email.toLowerCase();
        const phoneMatch =
          normalizedPhone.length >= 7 &&
          normalizePhone(apt.clientPhone).endsWith(normalizedPhone.slice(-10));
        return emailMatch || phoneMatch;
      })
      .map((apt) => apt.id);

    if (idsToLink.length > 0) {
      await this.prisma.appointment.updateMany({
        where: { id: { in: idsToLink } },
        data: { clientId: userId },
      });
    }
  }

  private buildAuthResponse(user: any, barberId: string | null) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);
    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        barberId,
      },
    };
  }
}
