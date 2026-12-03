import "../config/env.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { randomBytes } from "crypto";

import { connectDB } from "../config/db.js";
import { Staff } from "../models/Staff.js";
import { User } from "../models/User.js";
import { Customer } from "../models/Customer.js";

const run = async () => {
  const name = process.env.SEED_ADMIN_NAME || "Admin";
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env");
  }

  if (password.length < 8) {
    throw new Error("Admin password must be at least 8 characters.");
  }

  await connectDB();

  // Prevent accidental creation of another first Super Admin.
  const staffCount = await Staff.countDocuments();

  if (staffCount > 0) {
    throw new Error(
      "Staff account already exists. First Super Admin seeding is only allowed on an empty Staff collection.",
    );
  }

  // Check email across existing account collections.
  const [existingUser, existingCustomer] = await Promise.all([
    User.exists({ email }),
    Customer.exists({ email, isGuest: false }),
  ]);

  if (existingUser || existingCustomer) {
    throw new Error(
      "This email is already registered in another account collection. Use a different email.",
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const employeeId = `STF-${randomBytes(5).toString("hex").toUpperCase()}`;

  const admin = await Staff.create({
    name,
    email,
    passwordHash,
    phone: process.env.SEED_ADMIN_PHONE || "N/A",
    status: "active",
    role: "Super Admin",
    joiningDate: new Date(),
    designation: "Super Admin",
    address: process.env.SEED_ADMIN_ADDRESS || "Head Office",
    employeeId,
  });

  console.log("✅ Super Admin account created successfully!");
  console.log(`Email: ${admin.email}`);
  console.log(`Employee ID: ${admin.employeeId}`);
};

run()
  .catch((err) => {
    console.error("❌ Seeding failed:", err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
