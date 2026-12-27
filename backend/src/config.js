import 'dotenv/config'

export const config = {
  mongoUri: process.env.MONGO_URI,
  port: Number(process.env.PORT || 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || '*',
  jwtSecret: process.env.JWT_SECRET,
  inningsOvers: Number(process.env.INNINGS_OVERS || 20),
}
