// routes/games.js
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

function isOwner(game, userId) {
  return game && Number(game.authorId) === Number(userId)
}

function gameAchievements(gameId, userId) {
  return db.data.achievements.filter(achievement =>
    Number(achievement.gameId) === Number(gameId) &&
    Number(achievement.authorId) === Number(userId)
  )
}

function publicValue(value) {
  return value === 'public' ? 'public' : 'private'
}

function gameStatus(achievements) {
  if (achievements.length === 0) return '도전과제 없음'

  const completedCount = achievements.filter(
    achievement => achievement.progressStatus === '달성'
  ).length

  return completedCount === achievements.length ? '완료' : '진행 중'
}

function withSummary(game, userId) {
  const achievements = gameAchievements(game.id, userId)
  const completedCount = achievements.filter(
    achievement => achievement.progressStatus === '달성'
  ).length

  return {
    ...game,
    achievementCount: achievements.length,
    completedCount,
    calculatedStatus: gameStatus(achievements)
  }
}

function checkGameInput(title, genre) {
  if (!title) return '게임 제목을 입력하세요.'
  if (!genre) return '장르를 입력하세요.'
  return null
}

function renderMissing(res) {
  return res.status(404).send('게임을 찾을 수 없습니다.')
}

function renderForbidden(res) {
  return res.status(403).send('본인이 등록한 게임만 사용할 수 있습니다.')
}

router.get('/', requireLogin, (req, res) => {
  const q = text(req.query.q)
  const sort = req.query.sort || 'latest'
  const userId = req.session.user.id

  let games = db.data.games
    .filter(game => Number(game.authorId) === Number(userId))
    .map(game => withSummary(game, userId))

  if (q) {
    const keyword = q.toLowerCase()

    games = games.filter(game => {
      const target = [
        game.title,
        game.genre,
        game.memo,
        game.calculatedStatus
      ].join(' ').toLowerCase()

      return target.includes(keyword)
    })
  }

  if (sort === 'title') {
    games.sort((a, b) => text(a.title).localeCompare(text(b.title)))
  } else if (sort === 'genre') {
    games.sort((a, b) => text(a.genre).localeCompare(text(b.genre)))
  } else if (sort === 'status') {
    games.sort((a, b) => text(a.calculatedStatus).localeCompare(text(b.calculatedStatus)))
  } else if (sort === 'achievementCount') {
    games.sort((a, b) => b.achievementCount - a.achievementCount)
  } else {
    games.sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
  }

  res.render('games/list', {
    games,
    q,
    sort
  })
})

router.get('/new', requireLogin, (req, res) => {
  res.render('games/new', {
    error: null,
    form: {
      title: '',
      genre: '',
      memo: '',
      visibility: 'private'
    }
  })
})

router.post('/', requireLogin, async (req, res) => {
  const title = text(req.body.title)
  const genre = text(req.body.genre)
  const memo = text(req.body.memo)
  const visibility = publicValue(req.body.visibility)

  const error = checkGameInput(title, genre)
  if (error) {
    return res.render('games/new', {
      error,
      form: { title, genre, memo, visibility }
    })
  }

  const game = {
    id: nextId(db.data.games),
    authorId: req.session.user.id,
    authorName: req.session.user.username,
    title,
    genre,
    memo,
    visibility,
    steamAppId: text(req.body.steamAppId),
    createdAt: Date.now(),
    updatedAt: null
  }

  db.data.games.push(game)
  await db.write()

  res.redirect('/games')
})

router.get('/:id/edit', requireLogin, (req, res) => {
  const game = findGame(req.params.id)

  if (!game) return renderMissing(res)
  if (!isOwner(game, req.session.user.id)) return renderForbidden(res)

  res.render('games/edit', {
    game,
    error: null
  })
})

router.post('/:id/edit', requireLogin, async (req, res) => {
  const game = findGame(req.params.id)

  if (!game) return renderMissing(res)
  if (!isOwner(game, req.session.user.id)) return renderForbidden(res)

  const title = text(req.body.title)
  const genre = text(req.body.genre)
  const memo = text(req.body.memo)
  const visibility = publicValue(req.body.visibility)

  const error = checkGameInput(title, genre)
  if (error) {
    return res.render('games/edit', {
      game: { ...game, title, genre, memo, visibility },
      error
    })
  }

  game.title = title
  game.genre = genre
  game.memo = memo
  game.visibility = visibility
  game.steamAppId = text(req.body.steamAppId)
  game.updatedAt = Date.now()

  await db.write()

  res.redirect(`/games/${game.id}`)
})

router.get('/:id', requireLogin, (req, res) => {
  const game = findGame(req.params.id)

  if (!game) return renderMissing(res)
  if (!isOwner(game, req.session.user.id)) return renderForbidden(res)

  const achievements = gameAchievements(game.id, req.session.user.id)
  const calculatedStatus = gameStatus(achievements)

  res.render('games/detail', {
    game,
    achievements,
    calculatedStatus
  })
})

router.post('/:id/delete', requireLogin, async (req, res) => {
  const game = findGame(req.params.id)

  if (!game) return renderMissing(res)
  if (!isOwner(game, req.session.user.id)) return renderForbidden(res)

  db.data.games = db.data.games.filter(item => Number(item.id) !== Number(game.id))
  db.data.achievements = db.data.achievements.filter(
    achievement => Number(achievement.gameId) !== Number(game.id)
  )

  await db.write()

  res.redirect('/games')
})

export default router