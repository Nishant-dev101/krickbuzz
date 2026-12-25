import 'dotenv/config'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { connectDB } from '../src/db.js'
import { User } from '../src/models/User.js'

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD

if (!email || !password) {
  throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required')
}

try {
  await connectDB()
  const passwordHash = await bcrypt.hash(password, 10)
  await User.findOneAndUpdate(
    { email },
    {
      $set: { passwordHash, name: 'Admin', role: 'admin' },
      $setOnInsert: { email },
    },
    { upsert: true, runValidators: true },
  )
  console.log('Admin user seeded')
} finally {
  await mongoose.disconnect()
}
