import * as dotenv from 'dotenv';
dotenv.config({ path: __dirname + '/../.env' });
import { PrismaClient, Role, AmbulanceStatus, BedReadiness } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding demo data...');
  const passwordHash = await bcrypt.hash('Password123!', 10);

  // ── Wipe only the tables we own (safe re-run) ───────────────────────────
  await prisma.preAlert.deleteMany();
  await prisma.caseEvent.deleteMany();
  await prisma.dispatchAssignment.deleteMany();
  await prisma.locationPing.deleteMany();
  await prisma.emergencyCase.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.bed.deleteMany();
  await prisma.ward.deleteMany();
  await prisma.user.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.hospital.deleteMany();
  await prisma.ambulance.deleteMany();
  await prisma.caseCounter.deleteMany();

  // ── Hospital: two wards for the injury demo, two for maternity ──────────
  const hospital = await prisma.hospital.create({
    data: {
      name: 'Pilot General Hospital',
      services: ['maternity', 'trauma', 'general', 'cardiac'],
      wards: {
        create: [
          {
            name: 'Emergency / Trauma',
            beds: {
              create: [
                // READY — will be used for the injury demo
                {
                  label: 'Resus Bay 1',
                  readiness: BedReadiness.READY,
                  staffed: true,
                  responsiblePerson: 'Sr. Dlamini',
                  lastConfirmedAt: new Date(),
                },
                // PREPARING — demonstrates in-progress state
                {
                  label: 'Resus Bay 2',
                  readiness: BedReadiness.PREPARING,
                  staffed: true,
                  responsiblePerson: 'Sr. Sithole',
                  lastConfirmedAt: new Date(),
                },
                // UNAVAILABLE — demonstrates the full range of states
                {
                  label: 'Bay 3',
                  readiness: BedReadiness.UNAVAILABLE,
                  staffed: false,
                  lastConfirmedAt: null,
                },
              ],
            },
          },
          {
            name: 'Maternity',
            beds: {
              create: [
                // READY — will be used for the maternity demo
                {
                  label: 'Delivery Suite 1',
                  readiness: BedReadiness.READY,
                  staffed: true,
                  responsiblePerson: 'Sr. Nkosi',
                  lastConfirmedAt: new Date(),
                },
                // ALLOCATED — demonstrates mid-flow state
                {
                  label: 'Delivery Suite 2',
                  readiness: BedReadiness.ALLOCATED,
                  staffed: true,
                  responsiblePerson: 'Sr. Moyo',
                  lastConfirmedAt: new Date(),
                },
                // REQUESTED — demonstrates start of readiness flow
                {
                  label: 'Recovery Room 1',
                  readiness: BedReadiness.REQUESTED,
                  staffed: false,
                  lastConfirmedAt: new Date(),
                },
              ],
            },
          },
        ],
      },
    },
    include: { wards: { include: { beds: true } } },
  });

  const traumaWard    = hospital.wards.find(w => w.name === 'Emergency / Trauma')!;
  const maternityWard = hospital.wards.find(w => w.name === 'Maternity')!;

  // ── Ambulances ───────────────────────────────────────────────────────────
  const amb1 = await prisma.ambulance.create({
    data: {
      callSign: 'AMB-01',
      capability: 'ALS',
      equipment: ['defibrillator', 'oxygen', 'immobilisation board', 'IV kit'],
      status: AmbulanceStatus.AVAILABLE,
    },
  });

  const amb2 = await prisma.ambulance.create({
    data: {
      callSign: 'AMB-02',
      capability: 'MATERNITY',
      equipment: ['oxygen', 'neonatal kit', 'entonox', 'IV kit'],
      status: AmbulanceStatus.AVAILABLE,
    },
  });

  // ── Users ────────────────────────────────────────────────────────────────
  const users = [
    { email: 'admin@ecp.test',       role: Role.SYSTEM_ADMIN,         fullName: 'System Admin',              hospitalId: null,        ambulanceId: null      },
    { email: 'handler@ecp.test',     role: Role.CALL_HANDLER,         fullName: 'Call Handler Thandi',       hospitalId: null,        ambulanceId: null      },
    { email: 'supervisor@ecp.test',  role: Role.CLINICAL_SUPERVISOR,  fullName: 'Clinical Supervisor Bongani', hospitalId: null,      ambulanceId: null      },
    { email: 'crew@ecp.test',        role: Role.AMBULANCE_CREW,       fullName: 'Paramedic Sipho',           hospitalId: null,        ambulanceId: amb1.id   },
    { email: 'crew2@ecp.test',       role: Role.AMBULANCE_CREW,       fullName: 'Paramedic Lerato',          hospitalId: null,        ambulanceId: amb2.id   },
    { email: 'reception@ecp.test',   role: Role.HOSPITAL_RECEPTION,   fullName: 'Reception Zanele',          hospitalId: hospital.id, ambulanceId: null      },
    { email: 'clinician@ecp.test',   role: Role.CLINICIAN,            fullName: 'Dr Mokoena',                hospitalId: hospital.id, ambulanceId: null      },
    { email: 'coordinator@ecp.test', role: Role.DUTY_COORDINATOR,     fullName: 'Duty Coordinator Nomsa',    hospitalId: hospital.id, ambulanceId: null      },
    { email: 'wardmgr@ecp.test',     role: Role.WARD_MANAGER,         fullName: 'Ward Manager Precious',     hospitalId: hospital.id, ambulanceId: null      },
  ];

  for (const u of users) {
    await prisma.user.create({ data: { ...u, passwordHash } });
  }

  // ── Region counter (so case numbers start at 000001 cleanly) ────────────
  await prisma.caseCounter.create({ data: { region: 'GP', value: 0 } });

  console.log('\nSeed complete.');
  console.log('Password for all accounts: Password123!\n');
  console.log('Hospital ID:  ', hospital.id);
  console.log('Trauma ward:  ', traumaWard.id);
  console.log('Maternity ward:', maternityWard.id);
  console.log('\nBeds:');
  [...traumaWard.beds, ...maternityWard.beds].forEach(b =>
    console.log(`  ${b.label.padEnd(20)} ${b.readiness.padEnd(12)} staffed=${b.staffed}  id=${b.id}`)
  );
  console.log('\nAmbulances:');
  console.log(`  AMB-01 ALS       id=${amb1.id}`);
  console.log(`  AMB-02 MATERNITY id=${amb2.id}`);
}

main().finally(() => prisma.$disconnect());
