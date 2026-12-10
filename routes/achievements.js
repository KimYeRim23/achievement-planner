// routes/achievements.js
import express from 'express'
import db from '../db.js'
import { requireLogin } from './auth.js'

const router = express.Router()

function text(value) {
  return String(value || '').trim()
}

function nextId(items) {
  const ids = items.map(item => Number(item.id) || 0)
  return ids.length === 0 ? 1 : Math.max(...ids) + 1
}

function findGame(id) {
  return db.data.games.find(game => Number(game.id) === Number(id))
}

function findAchievement(id) {
  return db.data.achievements.find(achievement => Number(achievement.id) === Number(id))
}

function isOwner(item, userId) {
  return item && Number(item.authorId) === Number(userId)
}

function difficultyValue(value) {
  const selected = text(value)
  return selected || '보통'
}

function statusValue(value) {
  const selected = text(value)
  return selected || '진행 중'
}

function checkAchievementInput(title) {
  if (!title) return '도전과제 이름을 입력하세요.'
  return null
}

function renderGameMissing(res) {
  return res.status(404).send('게임을 찾을 수 없습니다.')
}

function renderAchievementMissing(res) {
  return res.status(404).send('도전과제를 찾을 수 없습니다.')
}

function renderForbidden(res) {
  return res.status(403).send('본인이 등록한 도전과제만 사용할 수 있습니다.')
}

router.get('/new', requireLogin, (req, res) => {
  const game = findGame(req.query.gameId)

  if (!game) return renderGameMissing(res)
  if (!isOwner(game, req.session.user.id)) return renderForbidden(res)

  res.render('achievements/new', {
    game,
    error: null,
    form: {
      title: '',
      description: '',
      difficulty: '보통',
      progressStatus: '진행 중',
      targetDate: ''
    }
  })
})

router.post('/', requireLogin, async (req, res) => {
  const gameId = Number(req.body.gameId)
  const game = findGame(gameId)

  if (!game) return renderGameMissing(res)
  if (!isOwner(game, req.session.user.id)) return renderForbidden(res)

  const title = text(req.body.title)
  const description = text(req.body.description)
  const difficulty = difficultyValue(req.body.difficulty)
  const progressStatus = statusValue(req.body.progressStatus)
  const targetDate = text(req.body.targetDate)

  const error = checkAchievementInput(title)
  if (error) {
    return res.render('achievements/new', {
      game,
      error,
      form: { title, description, difficulty, progressStatus, targetDate }
    })
  }

  const achievement = {
    id: nextId(db.data.achievements),
    gameId,
    authorId: req.session.user.id,
    authorName: req.session.user.username,
    title,
    description,
    difficulty,
    progressStatus,
    targetDate,
    createdAt: Date.now(),
    updatedAt: null
  }

  db.data.achievements.push(achievement)
  await db.write()

  res.redirect(`/games/${gameId}`)
})

router.get('/:id/edit', requireLogin, (req, res) => {
  const achievement = findAchievement(req.params.id)

  if (!achievement) return renderAchievementMissing(res)
  if (!isOwner(achievement, req.session.user.id)) return renderForbidden(res)

  const game = findGame(achievement.gameId)

  res.render('achievements/edit', {
    achievement,
    game,
    error: null
  })
})

router.post('/:id/edit', requireLogin, async (req, res) => {
  const achievement = findAchievement(req.params.id)

  if (!achievement) return renderAchievementMissing(res)
  if (!isOwner(achievement, req.session.user.id)) return renderForbidden(res)

  const title = text(req.body.title)
  const description = text(req.body.description)
  const difficulty = difficultyValue(req.body.difficulty)
  const progressStatus = statusValue(req.body.progressStatus)
  const targetDate = text(req.body.targetDate)

  const error = checkAchievementInput(title)
  if (error) {
    const game = findGame(achievement.gameId)

    return res.render('achievements/edit', {
      achievement: { ...achievement, title, description, difficulty, progressStatus, targetDate },
      game,
      error
    })
  }

  achievement.title = title
  achievement.description = description
  achievement.difficulty = difficulty
  achievement.progressStatus = progressStatus
  achievement.targetDate = targetDate
  achievement.updatedAt = Date.now()

  await db.write()

  res.redirect(`/games/${achievement.gameId}`)
})

router.post('/:id/toggle', requireLogin, async (req, res) => {
  const achievement = findAchievement(req.params.id)

  if (!achievement) return renderAchievementMissing(res)
  if (!isOwner(achievement, req.session.user.id)) return renderForbidden(res)

  achievement.progressStatus = achievement.progressStatus === '달성' ? '진행 중' : '달성'
  achievement.updatedAt = Date.now()

  await db.write()

  res.redirect(`/games/${achievement.gameId}`)
})

router.post('/:id/delete', requireLogin, async (req, res) => {
  const achievement = findAchievement(req.params.id)

  if (!achievement) return renderAchievementMissing(res)
  if (!isOwner(achievement, req.session.user.id)) return renderForbidden(res)

  const gameId = achievement.gameId

  db.data.achievements = db.data.achievements.filter(
    item => Number(item.id) !== Number(achievement.id)
  )

  await db.write()

  res.redirect(`/games/${gameId}`)
})

export default router