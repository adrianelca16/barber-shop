import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Barber Studio database...');

  // 1. Shop Settings
  await prisma.shopSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      shopName: 'Barber Studio',
      tagline: 'Cortes de precisión, barba y estilo clásico',
      address: 'Av. Principal, Centro Comercial Plaza, Local 4',
      whatsappNumber: '584121234567',
      currencySymbol: '$',
      showBsCurrency: true,
      bcvRate: 65.0,
      bcvAutoSync: true,
      timeFormat: '12h',
      lockDurationMinutes: 5,
      cancelMinHours: 2,
    },
  });

  const barberPasswordHash = await bcrypt.hash('barber123', 10);
  const clientPasswordHash = await bcrypt.hash('cliente123', 10);

  // 2. Barber 1 (Admin / Owner)
  const carlosUser = await prisma.user.upsert({
    where: { email: 'carlos@barberstudio.com' },
    update: {},
    create: {
      name: 'Carlos Mendoza',
      email: 'carlos@barberstudio.com',
      phone: '04121112233',
      passwordHash: barberPasswordHash,
      role: Role.ADMIN,
    },
  });

  const carlosBarber = await prisma.barber.upsert({
    where: { userId: carlosUser.id },
    update: {},
    create: {
      userId: carlosUser.id,
      displayName: 'Carlos Mendoza',
      nickname: 'El Maestro',
      bio: 'Especialista en degradados limpios, tijera clásica y perfilado de barba con navaja caliente. Más de 8 años cuidando cada detalle.',
      specialty: 'Skin Fade & Barba Clásica',
      yearsExperience: 8,
      avatarUrl:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
      instagram: '@carlos.barberstudio',
      whatsapp: '584121112233',
      averageServiceMinutes: 35,
      bufferMinutes: 5,
      useFixedDuration: false,
      sortOrder: 1,
      galleryImages: {
        create: [
          {
            imageUrl:
              'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=700&q=80',
            caption: 'Mid Fade texturizado',
          },
          {
            imageUrl:
              'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=700&q=80',
            caption: 'Perfilado de barba con navaja',
          },
          {
            imageUrl:
              'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=700&q=80',
            caption: 'Corte clásico a tijera',
          },
        ],
      },
    },
  });

  // 3. Barber 2
  const mateoUser = await prisma.user.upsert({
    where: { email: 'mateo@barberstudio.com' },
    update: {},
    create: {
      name: 'Mateo Rojas',
      email: 'mateo@barberstudio.com',
      phone: '04144445566',
      passwordHash: barberPasswordHash,
      role: Role.BARBER,
    },
  });

  const mateoBarber = await prisma.barber.upsert({
    where: { userId: mateoUser.id },
    update: {},
    create: {
      userId: mateoUser.id,
      displayName: 'Mateo Rojas',
      nickname: 'Fade King',
      bio: 'Apasionado por los cortes urbanos, taper fades, diseños geométricos y acabados impecables. Atención rápida y personalizada.',
      specialty: 'Taper Fade & Diseños Urbanos',
      yearsExperience: 5,
      avatarUrl:
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
      instagram: '@mateo.fadeking',
      whatsapp: '58414445566',
      averageServiceMinutes: 30,
      bufferMinutes: 5,
      useFixedDuration: false,
      sortOrder: 2,
      galleryImages: {
        create: [
          {
            imageUrl:
              'https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=700&q=80',
            caption: 'Low Taper Fade',
          },
          {
            imageUrl:
              'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=700&q=80',
            caption: 'Acabado con navaja y styling',
          },
          {
            imageUrl:
              'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=700&q=80',
            caption: 'High Fade moderno',
          },
        ],
      },
    },
  });

  // 4. Default Weekly Schedules (0=Sun off, 1-6 Mon-Sat 09:00-18:00 with lunch break 12:30-13:30)
  for (const barber of [carlosBarber, mateoBarber]) {
    for (let day = 0; day <= 6; day++) {
      await prisma.barberSchedule.upsert({
        where: {
          barberId_dayOfWeek: { barberId: barber.id, dayOfWeek: day },
        },
        update: {},
        create: {
          barberId: barber.id,
          dayOfWeek: day,
          isWorking: day !== 0, // Sunday off by default
          startTime: day === 6 ? '09:00' : '09:00',
          endTime: day === 6 ? '17:00' : '18:00',
          breakStart: '12:30',
          breakEnd: '13:30',
        },
      });
    }
  }

  // 5. Default Services
  const servicesCount = await prisma.service.count();
  if (servicesCount === 0) {
    await prisma.service.createMany({
      data: [
        {
          name: 'Corte Clásico / Degradado',
          description: 'Corte personalizado con máquina y tijera, lavado rápido y styling.',
          durationMinutes: 30,
          priceUsd: 10,
          sortOrder: 1,
        },
        {
          name: 'Barba Express & Perfilado',
          description: 'Diseño, rebaje y perfilado con navaja y bálsamo hidratante.',
          durationMinutes: 20,
          priceUsd: 6,
          sortOrder: 2,
        },
        {
          name: 'Combo Corte + Barba VIP',
          description: 'Corte completo, barba con toalla caliente, cejas y acabado premium.',
          durationMinutes: 50,
          priceUsd: 15,
          sortOrder: 3,
        },
        {
          name: 'Cejas & Contornos',
          description: 'Limpieza de cejas y retoque de patillas y cuello con navaja.',
          durationMinutes: 15,
          priceUsd: 4,
          sortOrder: 4,
        },
        {
          name: 'Corte Niño',
          description: 'Corte clásico o degradado para niños menores de 12 años.',
          durationMinutes: 25,
          priceUsd: 8,
          sortOrder: 5,
        },
      ],
    });
  }

  // 6. Demo Client
  await prisma.user.upsert({
    where: { email: 'cliente@demo.com' },
    update: {},
    create: {
      name: 'Juan Pérez',
      email: 'cliente@demo.com',
      phone: '04129998877',
      passwordHash: clientPasswordHash,
      role: Role.CLIENT,
    },
  });

  // 7. Default Membership Plans
  const plansCount = await prisma.membershipPlan.count();
  if (plansCount === 0) {
    await prisma.membershipPlan.createMany({
      data: [
        {
          name: 'Club Clásico Mensual',
          description: 'Ideal para mantener tu corte impecable cada semana durante el mes.',
          priceUsd: 28,
          durationDays: 30,
          cutsIncluded: 4,
          benefits: '4 cortes clásicos o degradados al mes\nPrioridad en horarios\nPerfilado de cejas incluido',
          isFeatured: false,
          sortOrder: 1,
        },
        {
          name: 'Membresía VIP Ilimitada',
          description: 'Cortes y barba ilimitados todo el mes con atención preferencial y cortesías.',
          priceUsd: 45,
          durationDays: 30,
          cutsIncluded: null,
          benefits: 'Cortes y barba ilimitados\nBebida fría de cortesía en cada visita\nToalla caliente y lavado premium\nPrioridad en agenda fines de semana',
          isFeatured: true,
          sortOrder: 2,
        },
      ],
    });
  }

  // 8. Default Payment Methods for Memberships
  const pmCount = await prisma.paymentMethod.count();
  if (pmCount === 0) {
    await prisma.paymentMethod.createMany({
      data: [
        {
          name: 'Pago Móvil',
          details: 'Banco Mercantil (0105)\nTeléfono: 0412-1234567\nCédula: V-18.123.456',
          currency: 'BS',
          requiresReference: true,
          sortOrder: 1,
        },
        {
          name: 'Zelle',
          details: 'Correo: pagos@barberstudio.com\nTitular: Carlos Mendoza',
          currency: 'USD',
          requiresReference: true,
          sortOrder: 2,
        },
        {
          name: 'Efectivo en Barbería',
          details: 'Paga directamente en recepción al llegar a tu próxima cita para activar tu membresía.',
          currency: 'BOTH',
          requiresReference: false,
          sortOrder: 3,
        },
      ],
    });
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
