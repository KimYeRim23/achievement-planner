import express from 'express'
import db from '../db.js'
import { requireLogin } from './auth.js'

const router = express.Router()
const STEAM_API_KEY = process.env.STEAM_API_KEY

function nextId(items) {
  if (!items || items.length === 0) return 1
  return Math.max(...items.map(item => item.id || 0)) + 1
}

async function fetchJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Steam API 요청 실패')
  return await res.json()
}

async function resolveSteamId(input) {
  const value = input.trim()

  if (/^\d{17}$/.test(value)) {
    return value
  }

  let vanity = value

  if (vanity.includes('steamcommunity.com/id/')) {
    vanity = vanity.split('steamcommunity.com/id/')[1].split('/')[0]
  }

  if (vanity.includes('steamcommunity.com/profiles/')) {
    const steamId = vanity.split('steamcommunity.com/profiles/')[1].split('/')[0]
    if (/^\d{17}$/.test(steamId)) return steamId
  }

  const url = `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${STEAM_API_KEY}&vanityurl=${encodeURIComponent(vanity)}`
  const data = await fetchJson(url)

  if (!data.response || data.response.success !== 1) {
    throw new Error('SteamID를 찾을 수 없습니다. SteamID64 또는 정확한 커스텀 URL 아이디를 입력하세요.')
  }

  return data.response.steamid
}

router.get('/connect', requireLogin, (req, res) => {
  res.render('steam/connect', { error: null })
})

router.post('/games', requireLogin, async (req, res) => {
  try {
    if (!STEAM_API_KEY) {
      throw new Error('.env에 STEAM_API_KEY가 없습니다.')
    }

    const { steamInput } = req.body
    const steamId = await resolveSteamId(steamInput)

    const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${STEAM_API_KEY}&steamid=${steamId}&include_appinfo=true&include_played_free_games=true&format=json`
    const data = await fetchJson(url)

    const games = data.response?.games || []

    if (games.length === 0) {
      throw new Error('게임 목록을 가져오지 못했습니다. Steam 프로필 또는 게임 세부 정보가 비공개일 수 있습니다.')
    }

    games.sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))

    res.render('steam/games', { steamId, games, error: null })
  } catch (err) {
    res.render('steam/connect', { error: err.message })
  }
})

router.post('/import', requireLogin, async (req, res) => {
  try {
    const { steamId, appid, gameName } = req.body

    const schemaUrl = `https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/?key=${STEAM_API_KEY}&appid=${appid}&l=koreana&format=json`
    const playerUrl = `https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?key=${STEAM_API_KEY}&steamid=${steamId}&appid=${appid}&l=koreana&format=json`

    const schemaData = await fetchJson(schemaUrl)
    const playerData = await fetchJson(playerUrl)

    const schemaAchievements = schemaData.game?.availableGameStats?.achievements || []
    const playerAchievements = playerData.playerstats?.achievements || []

    if (schemaAchievements.length === 0) {
      throw new Error('이 게임은 Steam API에서 도전과제 정보를 가져올 수 없습니다.')
    }

    let game = db.data.games.find(g =>
      g.authorId === req.session.user.id &&
      String(g.steamAppId) === String(appid)
    )

    if (!game) {
      game = {
        id: nextId(db.data.games),
        title: gameName,
        genre: '미분류',
        memo: 'Steam API로 가져온 게임입니다.',
        steamAppId: Number(appid),
        source: 'steam',
        authorId: req.session.user.id,
        authorName: req.session.user.username,
        createdAt: Date.now()
      }

      db.data.games.push(game)
    }

    let addedCount = 0
    let updatedCount = 0

    for (const schemaAch of schemaAchievements) {
      const playerAch = playerAchievements.find(a => a.apiname === schemaAch.name)
      const unlocked = playerAch?.achieved === 1

      const existing = db.data.achievements.find(a =>
        a.gameId === game.id &&
        a.authorId === req.session.user.id &&
        a.steamApiName === schemaAch.name
      )

      if (existing) {
        existing.progressStatus = unlocked ? '달성' : '진행 중'
        existing.unlockedAt = playerAch?.unlocktime ? playerAch.unlocktime * 1000 : null
        existing.updatedAt = Date.now()
        updatedCount++
      } else {
        db.data.achievements.push({
          id: nextId(db.data.achievements),
          gameId: game.id,
          authorId: req.session.user.id,
          authorName: req.session.user.username,
          title: schemaAch.displayName || schemaAch.name,
          description: schemaAch.description || 'Steam에서 가져온 도전과제입니다.',
          difficulty: '보통',
          progressStatus: unlocked ? '달성' : '진행 중',
          targetDate: '',
          steamApiName: schemaAch.name,
          steamAppId: Number(appid),
          source: 'steam',
          unlockedAt: playerAch?.unlocktime ? playerAch.unlocktime * 1000 : null,
          createdAt: Date.now()
        })

        addedCount++
      }
    }

    await db.write()

    res.redirect(`/games/${game.id}`)
  } catch (err) {
    res.status(500).send(err.message)
  }
})

export default router