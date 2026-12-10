// db.js — lowdb 초기화 (강의록 슬라이드 8과 동일)
import { Low } from 'lowdb'
import { JSONFile } from 'lowdb/node'

// 1) 저장 경로 지정
const adapter = new JSONFile('db.json')

// 2) 기본 구조(빈 컬렉션) 지정
const defaultData = {users: [], games: [], achievements: []}

// 3) Low 인스턴스 생성
const db = new Low(adapter, defaultData)

// 4) 파일 읽어서 db.data 채우기
await db.read()

// 첫 실행에서 db.json 이 비어 있으면 defaultData 가 들어가도록 한 번 write
if (!db.data || !db.data.users) {
  db.data = defaultData
  await db.write()
}

export default db
