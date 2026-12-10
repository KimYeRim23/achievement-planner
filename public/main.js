// public/main.js — 최소한의 클라이언트 스크립트
// 1) 삭제 등 위험한 폼 제출 전에 확인창 띄우기
document.querySelectorAll('form[data-confirm]').forEach(form => {
  form.addEventListener('submit', (e) => {
    const msg = form.getAttribute('data-confirm') || '계속 진행할까요?'
    if (!confirm(msg)) e.preventDefault()
  })
})
