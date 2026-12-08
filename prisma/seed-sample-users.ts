/**
 * LOCAL DEVELOPMENT ONLY. Adds one sample account for each role so the role limits can be tried out.
 * Every account uses the password "password", which is far too weak for a real site, so this script
 * refuses to run when NODE_ENV is "production". Safe to run again: accounts that exist are left alone.
 *
 *   npx tsx prisma/seed-sample-users.ts
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to create sample accounts with a weak password in production.");
  process.exit(1);
}

const prisma = new PrismaClient();
const PASSWORD = "password";

const SAMPLES = [
  { username: "admin2", name: "Ibrahim Naseem", email: "admin2@example.com", jobTitle: "Council Secretary", phone: "+960 7770001", role: "ADMIN" },
  { username: "editor", name: "Mariyam Shifa", email: "editor@example.com", jobTitle: "Communications Officer", phone: "+960 7770002", role: "EDITOR" },
  { username: "officer", name: "Aishath Rasheed", email: "officer@example.com", jobTitle: "Service Officer", phone: "+960 7770003", role: "OFFICER" },
  { username: "viewer", name: "Hussain Adam", email: "viewer@example.com", jobTitle: "Auditor", phone: "+960 7770004", role: "VIEWER" },
];

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  for (const u of SAMPLES) {
    const exists = await prisma.adminUser.findFirst({ where: { OR: [{ username: u.username }, { email: u.email }] } });
    if (exists) {
      console.log(`${u.username}: already exists, skipped`);
      continue;
    }
    await prisma.adminUser.create({ data: { ...u, passwordHash } });
    console.log(`${u.username}: created (${u.role})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
