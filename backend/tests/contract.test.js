import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const answerQuestion = vi.hoisted(() => vi.fn())
const moderate = vi.hoisted(() => vi.fn())

vi.mock('../src/services/ask.js', () => ({ answerQuestion }))
vi.mock('../src/services/moderation.js', () => ({ moderate }))

process.env.JWT_SECRET = 'contract-test-secret'
delete process.env.GEMINI_API_KEY
delete process.env.GROQ_API_KEY

const [{ createApp }, { Ball }, { User }, { Prediction }, { Message }] =
  await Promise.all([
    import('../src/app.js'),
    import('../src/models/Ball.js'),
    import('../src/models/User.js'),
    import('../src/models/Prediction.js'),
    import('../src/models/Message.js'),
  ])

const app = createApp()
let mongo
let signupCount = 0

const signUp = async () => {
  signupCount += 1
  const credentials = {
    name: `Fan ${signupCount}`,
    email: `fan-${signupCount}@example.test`,
    password: 'test-password',
  }
  const response = await request(app).post('/api/auth/signup').send(credentials)
  return { ...response.body, credentials, status: response.status }
}

const withToken = (token) => ({
  Authorization: `Bearer ${token}`,
})

describe('API contracts', () => {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    await mongoose.connect(mongo.getUri())
    await Promise.all([Ball.init(), User.init(), Prediction.init(), Message.init()])
    await Ball.create({
      matchId: 'demo',
      seq: 1,
      cycle: 1,
      innings: 1,
      over: 0,
      ball: 1,
      batter: 'Gill',
      bowler: 'Starc',
      runs: 0,
      extras: 0,
      legal: true,
      wicket: false,
    })
  })

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Prediction.deleteMany({}),
      Message.deleteMany({}),
    ])
    answerQuestion.mockResolvedValue('The current score is 0/0.')
    moderate.mockResolvedValue({ allowed: true, reason: null })
  })

  afterAll(async () => {
    await mongoose.disconnect()
    await mongo?.stop()
  })

  it('reports health', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok' })
  })

  it('returns token and user on signup and login, and rejects duplicate signup', async () => {
    const signup = await signUp()
    const { credentials } = signup
    const duplicate = await request(app)
      .post('/api/auth/signup')
      .send(credentials)
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password })

    expect(signup.status).toBe(201)
    expect(signup).toMatchObject({
      token: expect.any(String),
      user: {
        email: credentials.email,
        name: credentials.name,
        role: 'fan',
      },
    })
    expect(duplicate.status).toBe(409)
    expect(login.status).toBe(200)
    expect(login.body).toMatchObject({
      token: expect.any(String),
      user: {
        email: credentials.email,
        name: credentials.name,
        role: 'fan',
      },
    })
    expect(login.body.user).not.toHaveProperty('passwordHash')
  })

  it('returns balls newer than since in sequence order', async () => {
    await Ball.create([
      {
        matchId: 'demo',
        seq: 3,
        cycle: 1,
        innings: 1,
        over: 0,
        ball: 3,
        batter: 'Kohli',
        bowler: 'Cummins',
      },
      {
        matchId: 'demo',
        seq: 2,
        cycle: 1,
        innings: 1,
        over: 0,
        ball: 2,
        batter: 'Kohli',
        bowler: 'Cummins',
      },
    ])

    const response = await request(app).get('/api/matches/demo/balls?since=1')

    expect(response.status).toBe(200)
    expect(response.body.balls.map(({ seq }) => seq)).toEqual([2, 3])
  })

  it('returns all balls after since without a replay limit', async () => {
    const expectedSeqs = Array.from({ length: 1250 }, (_, index) => index + 1)
    await Ball.insertMany(
      expectedSeqs.map((seq) => ({ matchId: 'bulk', seq })),
    )

    try {
      const response = await request(app).get(
        '/api/matches/bulk/balls?since=0',
      )
      expect(response.status).toBe(200)
      expect(response.body.balls.map(({ seq }) => seq)).toEqual(expectedSeqs)
    } finally {
      await Ball.deleteMany({ matchId: 'bulk' })
    }
  })

  it('uses zero for invalid or negative since values', async () => {
    await Ball.create([
      { matchId: 'invalid-since', seq: 1 },
      { matchId: 'invalid-since', seq: 2 },
    ])

    try {
      for (const since of ['nope', '-1']) {
        const response = await request(app).get(
          `/api/matches/invalid-since/balls?since=${since}`,
        )
        expect(response.body.balls.map(({ seq }) => seq)).toEqual([1, 2])
      }
    } finally {
      await Ball.deleteMany({ matchId: 'invalid-since' })
    }
  })

  it('returns the latest batter and bowler in the scorecard', async () => {
    const latestBall = await Ball.findOne({ matchId: 'demo' })
      .sort({ cycle: -1, seq: -1 })
      .lean()
    const response = await request(app).get('/api/matches/demo/scorecard')

    expect(response.status).toBe(200)
    expect(response.body.latestBall).toEqual({
      batter: latestBall.batter,
      bowler: latestBall.bowler,
    })
  })

  it('requires authentication for predictions and validates buckets', async () => {
    const { token } = await signUp()
    const unauthorized = await request(app)
      .post('/api/matches/demo/predictions')
      .send({ innings: 1, over: 2, bucket: '0-5' })
    const invalid = await request(app)
      .post('/api/matches/demo/predictions')
      .set(withToken(token))
      .send({ innings: 1, over: 2, bucket: 'wrong' })

    expect(unauthorized.status).toBe(401)
    expect(invalid.status).toBe(400)
  })

  it('rejects duplicate and locked-over predictions', async () => {
    const { token } = await signUp()
    const headers = withToken(token)
    const first = await request(app)
      .post('/api/matches/demo/predictions')
      .set(headers)
      .send({ innings: 1, over: 2, bucket: '0-5' })
    const duplicate = await request(app)
      .post('/api/matches/demo/predictions')
      .set(headers)
      .send({ innings: 1, over: 2, bucket: '0-5' })
    const locked = await request(app)
      .post('/api/matches/demo/predictions')
      .set(headers)
      .send({ innings: 1, over: 0, bucket: '0-5' })

    expect(first.status).toBe(201)
    expect(duplicate.status).toBe(409)
    expect(locked.status).toBe(409)
  })

  it('requires authentication for chat and blocks moderated text', async () => {
    const { token } = await signUp()
    const unauthorized = await request(app)
      .post('/api/matches/demo/chat')
      .send({ text: 'Hello fans' })
    moderate.mockResolvedValueOnce({ allowed: false, reason: 'llm' })
    const blocked = await request(app)
      .post('/api/matches/demo/chat')
      .set(withToken(token))
      .send({ text: 'You idiot' })

    expect(unauthorized.status).toBe(401)
    expect(blocked.status).toBe(422)
  })

  it('limits chat to five messages per user in ten seconds', async () => {
    const { token } = await signUp()
    const responses = []

    for (let index = 0; index < 6; index += 1) {
      responses.push(
        await request(app)
          .post('/api/matches/demo/chat')
          .set(withToken(token))
          .send({ text: `Message ${index + 1}` }),
      )
    }

    expect(responses.slice(0, 5).map(({ status }) => status)).toEqual([
      201, 201, 201, 201, 201,
    ])
    expect(responses[5].status).toBe(429)
  }, 30_000)

  it('allows only admins to simulate a ball', async () => {
    const { token, credentials } = await signUp()
    const forbidden = await request(app)
      .post('/api/matches/demo/simulate')
      .set(withToken(token))
    await User.updateOne(
      { email: credentials.email },
      { $set: { role: 'admin' } },
    )
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password })
    const unauthorized = await request(app).post('/api/matches/demo/simulate')
    const success = await request(app)
      .post('/api/matches/demo/simulate')
      .set(withToken(adminLogin.body.token))

    expect(unauthorized.status).toBe(401)
    expect(forbidden.status).toBe(403)
    expect(success.status).toBe(200)
    expect(success.body.ball).toHaveProperty('seq')
  })

  it('returns an answer from Ask the Match', async () => {
    const response = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current score?' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ answer: 'The current score is 0/0.' })
  })
})
