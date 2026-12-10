import * as dotenv from 'dotenv';
dotenv.config({ path: __dirname + '/../.env' });
import { PrismaClient, Role, AmbulanceStatus, BedReadiness } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
const prisma = new PrismaClient();
async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);
  const hospital = await prisma.hospital.create({
    data: {
      name: 'Pilot General Hospital',
      services: ['maternity', 'trauma', 'general'],
      wards: { create: [
        { name: 'Emergency', beds: { create: [
          { label: 'ER-1', readiness: BedReadiness.READY, staffed: true, responsiblePerson: 'Sr. Dlamini', lastConfirmedAt: new Date() },
          { label: 'ER-2', readiness: BedReadiness.UNAVAILABLE, staffed: false },
        ] } },
        { name: 'Maternity', beds: { create: [
          { label: 'MAT-1', readiness: BedReadiness.PREPARING, staffed: true, responsiblePerson: 'Sr. Nkosi', lastConfirmedAt: new Date() },
        ] } },
      ] },
    },
  });
  const a1 = await prisma.ambulance.create({ data: { callSign: 'AMB-01', capability: 'ALS', equipment: ['defibrillator','oxygen'], status: AmbulanceStatus.AVAILABLE } });
  const a2 = await prisma.ambulance.create({ data: { callSign: 'AMB-02', capability: 'MATERNITY', equipment: ['oxygen','neonatal kit'], status: AmbulanceStatus.AVAILABLE } });
  const users = [
    { email: 'admin@ecp.test', role: Role.SYSTEM_ADMIN, fullName: 'System Admin' },
    { email: 'handler@ecp.test', role: Role.CALL_HANDLER, fullName: 'Call Handler Thandi' },
    { email: 'supervisor@ecp.test', role: Role.CLINICAL_SUPERVISOR, fullName: 'Clinical Supervisor' },
    { email: 'crew@ecp.test', role: Role.AMBULANCE_CREW, fullName: 'Crew Sipho', ambulanceId: a1.id },
    { email: 'crew2@ecp.test', role: Role.AMBULANCE_CREW, fullName: 'Crew Lerato', ambulanceId: a2.id },
    { email: 'reception@ecp.test', role: Role.HOSPITAL_RECEPTION, fullName: 'Reception', hospitalId: hospital.id },
    { email: 'clinician@ecp.test', role: Role.CLINICIAN, fullName: 'Dr Mokoena', hospitalId: hospital.id },
    { email: 'coordinator@ecp.test', role: Role.DUTY_COORDINATOR, fullName: 'Duty Coordinator', hospitalId: hospital.id },
  ];
  for (const u of users) await prisma.user.create({ data: { ...u, passwordHash } });
  console.log('Seed complete. Password for all users: Password123!');
}
main().finally(() => prisma.$disconnect());
