// app.js — Express 서버 진입점
import express from 'express'
import morgan from 'morgan'
import session from 'express-session'
import path from 'path'
import { fileURLToPath } from 'url'

import 'dotenv/config'
import steamRouter from './routes/steam.js'

import db from './db.js'
import authRouter from './routes/auth.js'
import gamesRouter from './routes/games.js'
import usersRouter from './routes/users.js'
import achievementsRouter from './routes/achievements.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()
const PORT = process.env.PORT || 3000

// ─── 공통 인증 확인 미들웨어 ─────────────────────────────
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login')
  next()
}

// ─── 미들웨어 ─────────────────────────────

// 0) 로그 기록
app.use(morgan('dev'))

// 1) 정적 파일
app.use(express.static(path.join(__dirname, 'public')))

// 2) 폼 데이터 파싱
app.use(express.urlencoded({ extended: true }))

// 3) 세션
app.use(session({
  resave: false,
  saveUninitialized: false,
  secret: process.env.SESSION_SECRET || 'demo-secret-please-change',
  cookie: {
    httpOnly: true,
    secure: false,
    maxAge: 1000 * 60 * 60
  },
  name: 'achievement-planner'
}))

// 4) 템플릿 엔진 — EJS
app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, 'views'))

// 5) 전역 로그인 상태 — 모든 EJS에서 currentUser 사용 가능
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null
  next()
})

// ─── 라우트 ─────────────────────────────

// 홈
app.get('/', (req, res) => {
  res.render('index')
})

// 마이페이지 — 내 도전과제 통계 대시보드
app.get('/mypage', requireLogin, (req, res) => {
  const user = req.session.user

  const myGames = db.data.games.filter(g => g.authorId === user.id)
  const myAchievements = db.data.achievements.filter(a => a.authorId === user.id)

  const completedAchievements = myAchievements.filter(a => a.progressStatus === '달성')
  const unfinishedAchievements = myAchievements.filter(a => a.progressStatus !== '달성')
  const publicGames = myGames.filter(g => g.visibility === 'public')

  const achievementRate = myAchievements.length === 0
    ? 0
    : Math.round((completedAchievements.length / myAchievements.length) * 100)

  const genreSummary = []

  myGames.forEach(game => {
    const genre = game.genre || '미분류'
    const gameAchievements = myAchievements.filter(a => a.gameId === game.id)
    const completed = gameAchievements.filter(a => a.progressStatus === '달성')

    let found = genreSummary.find(item => item.genre === genre)

    if (!found) {
      found = {
        genre,
        total: 0,
        completed: 0,
        rate: 0
      }
      genreSummary.push(found)
    }

    found.total += gameAchievements.length
    found.completed += completed.length
  })

  genreSummary.forEach(item => {
    item.rate = item.total === 0 ? 0 : Math.round((item.completed / item.total) * 100)
  })

  genreSummary.sort((a, b) => b.rate - a.rate)

  const bestGenre = genreSummary.length === 0 ? null : genreSummary[0]

  res.render('mypage', {
    user,
    myGames,
    myAchievements,
    completedAchievements,
    unfinishedAchievements,
    publicGames,
    achievementRate,
    genreSummary,
    bestGenre
  })
})

// 라우터 연결
app.use('/', authRouter)
app.use('/games', gamesRouter)
app.use('/achievements', achievementsRouter)
app.use('/users', usersRouter)
app.use('/steam', steamRouter)
// 404 에러 처리
app.use((req, res) => {
  res.status(404).send(`${req.method} ${req.path} is NOT FOUND`)
})

// 500 서버 에러 처리
app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).send('Something broke!')
})

app.listen(PORT, () => {
  console.log(`▶ http://localhost:${PORT}에서 대기중`)
})