/**
 * Hook de e-mail do reset de senha do Huram.
 *
 * O PocketBase v0.23+ guarda os templates de e-mail POR COLEÇÃO DE AUTENTICAÇÃO
 * (collections.users.resetPasswordTemplate, não mais em settings().meta).
 * O template padrão aponta para o Admin UI ({ACTION_URL}), que é inútil para o
 * usuário do ERP. Este hook reescreve o link do corpo HTML para a rota real do
 * app: {ORIGEM}/redefinir-senha?token={TOKEN}&email={EMAIL}.
 *
 * IMPORTANTE: o origin vem da própria requisição (e.request.url) — o e-mail
 * funciona igual no preview (.shrd03-1.internal.goskip.dev), no domínio
 * próprio e em produção, sem configuração extra.
 *
 * JSVM v0.23+: handlers de mailer precisam chamar e.next().
 */
routerAdd('GET', '/backend/v1/auth/password-reset-template-test', (e) => {
  const url = e.request.url
  const origin = url.scheme + '://' + url.host
  const fakeToken = 'TESTE-TOKEN-123'
  const resetPath = origin + '/redefinir-senha?token=' + fakeToken + '&email=exemplo%40dominio.com'

  const appUrl = $app.settings().meta.appName || 'Huram'
  const html =
    '<p>Olá,</p>' +
    '<p>Você solicitou a redefinição de senha no <strong>' +
    appUrl +
    '</strong>.</p>' +
    '<p>Para escolher uma nova senha, clique no botão abaixo (válido por 30 minutos):</p>' +
    '<p><a href="' +
    resetPath +
    '" style="display:inline-block;padding:12px 24px;background:#063D30;color:#ffffff;' +
    'text-decoration:none;border-radius:8px;font-weight:bold;">Redefinir minha senha</a></p>' +
    '<p>Se você não solicitou isso, ignore este e-mail.</p>'

  return e.json(200, {
    origin: origin,
    reset_path: resetPath,
    subject: 'Redefinição de senha — ' + appUrl,
    html_preview: html,
  })
})

onMailerBeforeRecordResetPasswordSend((e) => {
  const url = e.request.url
  const origin = url.scheme + '://' + url.host
  const token = e.record.passwordResetToken()
  const email = e.record.email()
  const resetPath =
    origin +
    '/redefinir-senha?token=' +
    encodeURIComponent(token) +
    '&email=' +
    encodeURIComponent(email)

  const appName = $app.settings().meta.appName || 'Huram'
  const html =
    '<p>Olá,</p>' +
    '<p>Você solicitou a redefinição de senha no <strong>' +
    appName +
    '</strong>.</p>' +
    '<p>Para escolher uma nova senha, clique no botão abaixo (link válido por 30 minutos):</p>' +
    '<p><a href="' +
    resetPath +
    '" style="display:inline-block;padding:12px 24px;background:#063D30;color:#ffffff;' +
    'text-decoration:none;border-radius:8px;font-weight:bold;">Redefinir minha senha</a></p>' +
    '<p style="word-break:break-all;font-size:12px;color:#666">Se o botão não funcionar, copie e cole este endereço no navegador:<br/>' +
    resetPath +
    '</p>' +
    '<p>Se você não solicitou isso, ignore este e-mail e sua senha permanecerá a mesma.</p>'

  e.message.html = html
  e.message.subject = 'Redefinição de senha — ' + appName
  e.next()
}, 'users')
