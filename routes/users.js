// routes/users.js — 이용자 목록 + 공개 도전과제 조회
import express from 'express'
import db from '../db.js'

const router = express.Router()

function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login')
  next()
}

// 이용자 목록 — 정렬 포함
router.get('/', requireLogin, (req, res) => {
  const sort = req.query.sort || 'username'

  const users = db.data.users.map(u => {
    const publicGames = db.data.games.filter(g => g.authorId === u.id && g.visibility === 'public')
    const publicAchievements = db.data.achievements.filter(a => publicGames.some(g => g.id === a.gameId))

    return {
      id: u.id,
      username: u.username,
      createdAt: u.createdAt,
      publicGameCount: publicGames.length,
      publicAchievementCount: publicAchievements.length
    }
  })

  if (sort === 'gameCount') {
    users.sort((a, b) => b.publicGameCount - a.publicGameCount)
  } else if (sort === 'achievementCount') {
    users.sort((a, b) => b.publicAchievementCount - a.publicAchievementCount)
  } else if (sort === 'createdAt') {
    users.sort((a, b) => b.createdAt - a.createdAt)
  } else {
    users.sort((a, b) => a.username.localeCompare(b.username))
  }

  res.render('users/list', { users, sort })
})

// 특정 이용자의 공개 게임/도전과제 — 검색 / 정렬 포함
router.get('/:id', requireLogin, (req, res) => {
  const userId = Number(req.params.id)
  const q = (req.query.q || '').trim()
  const sort = req.query.sort || 'latest'

  const user = db.data.users.find(u => u.id === userId)

  if (!user) return res.status(404).send('사용자가 없습니다.')

  if (userId === req.session.user.id) {
    return res.redirect('/mypage')
  }

  let games = db.data.games
    .filter(g => g.authorId === userId && g.visibility === 'public')
    .map(g => {
      let achievements = db.data.achievements.filter(a => a.gameId === g.id)

      let calculatedStatus = '도전과제 없음'

      if (achievements.length > 0) {
        const allDone = achievements.every(a => a.progressStatus === '달성')
        calculatedStatus = allDone ? '도전과제 전체 완료' : '도전과제 미완료'
      }

      if (q) {
        const keyword = q.toLowerCase()

        const gameHit =
          g.title.toLowerCase().includes(keyword) ||
          g.genre.toLowerCase().includes(keyword) ||
          calculatedStatus.toLowerCase().includes(keyword)

        if (!gameHit) {
          achievements = achievements.filter(a =>
            a.title.toLowerCase().includes(keyword) ||
            a.description.toLowerCase().includes(keyword) ||
            a.difficulty.toLowerCase().includes(keyword) ||
            a.progressStatus.toLowerCase().includes(keyword) ||
            a.targetDate.toLowerCase().includes(keyword)
          )
        }
      }

      if (sort === 'achievementTitle') {
        achievements.sort((a, b) => a.title.localeCompare(b.title))
      } else if (sort === 'difficulty') {
        achievements.sort((a, b) => a.difficulty.localeCompare(b.difficulty))
      } else if (sort === 'progressStatus') {
        achievements.sort((a, b) => a.progressStatus.localeCompare(b.progressStatus))
      } else if (sort === 'targetDate') {
        achievements.sort((a, b) => a.targetDate.localeCompare(b.targetDate))
      } else {
        achievements.sort((a, b) => b.createdAt - a.createdAt)
      }

      return {
        ...g,
        achievements,
        calculatedStatus,
        achievementCount: achievements.length
      }
    })

  if (q) {
    const keyword = q.toLowerCase()

    games = games.filter(g =>
      g.achievements.length > 0 ||
      g.title.toLowerCase().includes(keyword) ||
      g.genre.toLowerCase().includes(keyword) ||
      g.calculatedStatus.toLowerCase().includes(keyword)
    )
  }

  if (sort === 'gameTitle') {
    games.sort((a, b) => a.title.localeCompare(b.title))
  } else if (sort === 'genre') {
    games.sort((a, b) => a.genre.localeCompare(b.genre))
  } else if (sort === 'gameStatus') {
    games.sort((a, b) => a.calculatedStatus.localeCompare(b.calculatedStatus))
  } else if (sort === 'achievementCount') {
    games.sort((a, b) => b.achievementCount - a.achievementCount)
  } else {
    games.sort((a, b) => b.createdAt - a.createdAt)
  }

  res.render('users/detail', { user, games, q, sort })
})

export default router