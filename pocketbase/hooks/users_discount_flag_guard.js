// GUARDA do campo users.pode_desconto_acima — decisão Jetro (v0.0.796):
// "essa opção só poderá ser liberada pelo Huram e por um usuário SUP,
// não poderá ser autorizada pelo AvatarFV".
//
// Regra aplicada no SERVIDOR (defesa real, além do front-end):
//  - A alteração de pode_desconto_acima SÓ é aceita quando o chamador é um
//    usuário autenticado do Huram com papel SUP (nível irrestrito). O e-mail
//    institucional alineelaana@gmail.com é tratado como SUP, igual ao
//    front-end (use-auth).
//  - Qualquer chamador não-SUP (admin comum, vendedor, ou integração AvatarFV
//    via X-Avatar-Token — que não tem sessão de usuário alguma) recebe 403
//    quando o campo muda de valor.
//  - Alterações que NÃO tocam o campo passam normalmente: o fluxo existente
//    de edição de usuário (senha, dados cadastrais, vínculos) não é afetado.
//  - Padrão do projeto: lógica INLINE dentro do callback (JSVM não permite
//    referência a funções de topo) e e.next() SEMPRE chamado no fim.
onRecordUpdateRequest((e) => {
  // Valor novo enviado na requisição
  var novoValor = e.record.getBool('pode_desconto_acima')

  // Valor original gravado no banco (estado confiável, não o do cliente)
  var valorOriginal = false
  try {
    var original = $app.findRecordById('users', e.record.id)
    if (original) {
      valorOriginal = original.getBool('pode_desconto_acima')
    }
  } catch (findErr) {
    // Registro não localizado: deixa o fluxo normal responder (404 natural)
    e.next()
    return
  }

  // Campo não mudou: qualquer fluxo existente continua funcionando
  if (novoValor === valorOriginal) {
    e.next()
    return
  }

  // O campo mudou: só SUP autenticado do Huram pode alterá-lo
  var isSup = false
  var authUser = e.auth
  if (authUser) {
    var role = ''
    var email = ''
    try {
      // Estado real do solicitante direto do banco (não confia no token puro)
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
    // Bloqueia a requisição INTEIRA (não só o campo): sem SUP, ninguém grava
    // uma mudança de alçada comercial — nem AvatarFV, nem admin comum.
    return e.forbiddenError(
      "Somente um usuário SUP do Huram pode alterar a opção 'Pode vender com desconto acima do permitido'. A integração Avatar FV não tem autorização sobre este campo.",
    )
  }

  e.next()
}, 'users')
