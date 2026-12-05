import { PrismaClient, type Role } from '@prisma/client'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'

dotenv.config()

const prisma = new PrismaClient()

const accounts: Array<{ name: string; email: string; role: Role }> = [
  { name: 'Kishor Lokhande', email: 'lokhande.kishor@mahindra.com', role: 'ADMIN' },
  { name: 'Sunil Akolkar', email: 'akolkar.sunil@mahindra.com', role: 'EMPLOYEE' },
  { name: 'Amol Ramkar', email: 'ramkar.amol@mahindra.com', role: 'EMPLOYEE' },
  { name: 'Vaibhav Deshmukh', email: 'deshmukh.vaibhav@mahindra.com', role: 'EMPLOYEE' },
  { name: 'Ramesh Patil', email: 'patil.ramesh4@mahindra.com', role: 'EMPLOYEE' },
  { name: 'Prashant Patil', email: 'patil.prashant21@mahindra.com', role: 'EMPLOYEE' },
]

function initialPassword(name: string): string {
  const firstName = name.trim().split(/\s+/)[0]?.toLowerCase()
  if (!firstName) throw new Error(`Cannot build a password for ${name}`)
  return `${firstName}123`
}

async function main() {
  for (const account of accounts) {
    const email = account.email.trim().toLowerCase()
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      console.log(`${account.name} already exists. Seed left that account unchanged.`)
      continue
    }

    await prisma.user.create({
      data: {
        name: account.name,
        email,
        passwordHash: await bcrypt.hash(initialPassword(account.name), 12),
        role: account.role,
        isActive: true,
      },
    })
    console.log(`Created ${account.role.toLowerCase()} ${account.name}`)
  }
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
