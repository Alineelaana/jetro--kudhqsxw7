// GUARDA dos campos users.liberador / users.liberador_tipos — v0.0.797:
// segue o padrão do users_discount_flag_guard.js (pode_desconto_acima):
//  - A alteração de liberador ou liberador_tipos SÓ é aceita quando o chamador
//    é um usuário autenticado do Huram com papel SUP. O e-mail institucional
//    alineelaana@gmail.com é tratado como SUP, igual ao front-end (use-auth).
//  - Qualquer chamador não-SUP (admin comum, vendedor, ou integração AvatarFV
//    via X-Avatar-Token — que não tem sessão de usuário) recebe 403.
//  - Alterações que NÃO tocam esses campos passam normalmente.
//  - Padrão do projeto: lógica INLINE dentro do callback (JSVM) e e.next() sempre.
onRecordUpdateRequest((e) => {
  var novoLiberador = e.record.getBool('liberador')
  var novosTipos = e.record.getString('liberador_tipos')

  var valorOriginalLiberador = false
  var valorOriginalTipos = ''
  try {
    var original = $app.findRecordById('users', e.record.id)
    if (original) {
      valorOriginalLiberador = original.getBool('liberador')
      valorOriginalTipos = original.getString('liberador_tipos')
    }
  } catch (findErr) {
    e.next()
    return
  }

  var mudou = novoLiberador !== valorOriginalLiberador || novosTipos !== valorOriginalTipos
  if (!mudou) {
    e.next()
    return
  }

  var isSup = false
  var authUser = e.auth
  if (authUser) {
    var role = ''
    var email = ''
    try {
      var realAuthUser = $app.findRecordById('users', authUser.id)
      if (realAuthUser) {
        role = realAuthUser.getString('role')
        email = realAuthUser.getString('email')
      }
    } catch (_) {
      role = authUser.getString('role')
      email = authUser.getString('email')
    }
    isSup =
      String(role).toUpperCase() === 'SUP' ||
      String(email).toLowerCase() === 'alineelaana@gmail.com'
  }

  if (!isSup) {
    return e.forbiddenError(
      "Somente um usuário SUP do Huram pode alterar as opções de 'Liberador' (flag e tipos de liberação). A integração Avatar FV não tem autorização sobre estes campos.",
    )
  }

  e.next()
}, 'users')
