import bcrypt from 'bcryptjs';
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Batch } from '../models/Batch.model.js';
import { Settings } from '../models/Settings.model.js';
import { StaffAdmin } from '../models/StaffAdmin.model.js';
import { Student } from '../models/Student.model.js';
import { User } from '../models/User.model.js';
import { SEED_BATCHES, SEED_SETTINGS, SEED_STAFF_ADMINS, SEED_STUDENTS } from './seedData.js';

async function runSeeder() {
  await connectDB();

  const adminPassHash = await bcrypt.hash('Admin@123456', 10);
  const studentPassHash = await bcrypt.hash('Student@123456', 10);

  await Settings.findOneAndUpdate({ key: 'global' }, SEED_SETTINGS, { upsert: true });

  for (const batch of SEED_BATCHES) {
    await Batch.findOneAndUpdate({ id: batch.id }, batch, { upsert: true });
  }

  for (const staff of SEED_STAFF_ADMINS) {
    await StaffAdmin.findOneAndUpdate({ id: staff.id }, staff, { upsert: true });
    await User.findOneAndUpdate(
      { email: staff.email },
      {
        uid: staff.uid,
        email: staff.email,
        passwordHash: adminPassHash,
        displayName: staff.fullName,
        role: 'teacher',
        profileCompleted: true,
        emailVerified: true,
        updatedAt: new Date().toISOString(),
      },
      { upsert: true }
    );
  }

  for (const stu of SEED_STUDENTS) {
    await Student.findOneAndUpdate({ id: stu.id }, stu, { upsert: true });
    await User.findOneAndUpdate(
      { email: stu.email },
      {
        uid: stu.uid,
        email: stu.email,
        passwordHash: studentPassHash,
        displayName: stu.fullName,
        role: 'student',
        profileCompleted: true,
        studentDocId: stu.id,
        emailVerified: true,
        updatedAt: new Date().toISOString(),
      },
      { upsert: true }
    );
  }

  console.log('[seed] Seeded Admin: shaheer.dev.ali@gmail.com / Admin@123456');
  console.log('[seed] Seeded Student: bilal.ahmed@students.smit.edu / Student@123456');
  await mongoose.disconnect();
}

runSeeder().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
