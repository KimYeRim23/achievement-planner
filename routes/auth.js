// routes/auth.js
import express from 'express'
import crypto from 'crypto'
import { promisify } from 'util'
import db from '../db.js'

const router = express.Router()

// ─── 비밀번호 해시 (Node 기본 crypto의 scrypt 사용) ─────────────
// 저장 형식: scrypt$<salt hex>$<hash hex>
const scrypt = promisify(crypto.scrypt)
const KEY_LENGTH = 64

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = await scrypt(password, salt, KEY_LENGTH)
  return `scrypt$${salt}$${hash.toString('hex')}`
}

async function verifyPassword(password, stored) {
  const [scheme, salt, hashHex] = String(stored || '').split('$')
  if (scheme !== 'scrypt' || !salt || !hashHex) return false

  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scrypt(password, salt, expected.length)
  return crypto.timingSafeEqual(expected, actual)
}

function isHashed(stored) {
  return String(stored || '').startsWith('scrypt$')
}

// 로그인이 필요한 기능에서 공통으로 사용
export function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login')
  }
  next()
}

function cleanText(value) {
  return String(value || '').trim()
}

function getNextUserId() {
  const ids = db.data.users.map(user => Number(user.id) || 0)
  return ids.length === 0 ? 1 : Math.max(...ids) + 1
}

function findUser(username) {
  return db.data.users.find(user => user.username === username)
}

function makeSessionUser(user) {
  return {
    id: user.id,
    username: user.username
  }
}

function checkSignup(username, password) {
  if (!username || !password) return '아이디와 비밀번호를 모두 입력하세요.'
  if (username.length < 3) return '아이디는 3글자 이상 입력하세요.'
  if (password.length < 4) return '비밀번호는 4글자 이상 입력하세요.'
  return null
}

function checkLogin(username, password) {
  if (!username || !password) return '아이디와 비밀번호를 모두 입력하세요.'
  return null
}

router.get('/signup', (req, res) => {
  if (req.session.user) {
    return res.redirect('/games')
  }

  res.render('auth/signup', {
    error: null,
    form: { username: '' }
  })
})

router.post('/signup', async (req, res) => {
  const username = cleanText(req.body.username)
  const password = cleanText(req.body.password)

  const error = checkSignup(username, password)
  if (error) {
    return res.render('auth/signup', {
      error,
      form: { username }
    })
  }

  if (findUser(username)) {
    return res.render('auth/signup', {
      error: '이미 사용 중인 아이디입니다.',
      form: { username }
    })
  }

  const user = {
    id: getNextUserId(),
    username,
    password: await hashPassword(password),
    role: username === 'admin' ? 'admin' : 'user',
    createdAt: Date.now()
  }

  db.data.users.push(user)
  await db.write()

  res.redirect('/login')
})

router.get('/login', (req, res) => {
  if (req.session.user) {
    return res.redirect('/games')
  }

  res.render('auth/login', {
    error: null,
    form: { username: '' }
  })
})

router.post('/login', async (req, res) => {
  const username = cleanText(req.body.username)
  const password = cleanText(req.body.password)

  const error = checkLogin(username, password)
  if (error) {
    return res.render('auth/login', {
      error,
      form: { username }
    })
  }

  const user = findUser(username)

  let ok = false
  if (user) {
    if (isHashed(user.password)) {
      ok = await verifyPassword(password, user.password)
    } else if (user.password === password) {
      // 예전에 평문으로 저장된 계정: 로그인에 성공하면 해시로 바꿔 저장
      ok = true
      user.password = await hashPassword(password)
      await db.write()
    }
  }

  if (!ok) {
    return res.render('auth/login', {
      error: '아이디 또는 비밀번호가 일치하지 않습니다.',
      form: { username }
    })
  }

  req.session.user = makeSessionUser(user)

  res.redirect('/games')
})

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('achievement-planner')
    res.redirect('/')
  })
})

export default router