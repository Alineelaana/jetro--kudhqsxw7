/// Ativação do domínio Huram nos e-mails do sistema.
///
/// O domínio huram.com.br está configurado e no ar como URL de produção do projeto.
/// Com isso, os remetentes/destinatários de e-mail que ficaram pendentes na varredura
/// de marca Jetro→Huram são agora migrados para @huram.com.br:
///
///  1. settings.jeh_notification_recipients (destino das notificações de leads da Jeh):
///     'comercial@jetro.com.br' -> 'comercial@huram.com.br' (somente se ainda apontar para @jetro.com.br;
///     um valor personalizado definido pelo usuário é preservado).
///  2. settings.jeh_lead_source / jeh_greeting_message / jeh_unanswered_default_message /
///     jeh_lgpd_notice: textos visíveis 'Jetro' -> 'Huram' (idempotente).
///  3. Remetente efetivo do PocketBase (settings meta senderAddress/senderName):
///     se ainda apontar para @jetro.com.br (ou vazio), passa a 'no-reply@huram.com.br' com
///     nome de exibição 'HURAM'. Fallback do código nos hooks já é 'no-reply@huram.com.br'.
///
/// Idempotente: roda novamente sem efeito em uma base já migrada.
/// Não altera identificadores técnicos (JetroTable, jetrosup, jetro:*, jetro-*).

migrate(
  (app) => {
    // 1. Destinatário comercial das notificações de leads
    try {
      let rec = null
      try {
        rec = app.findFirstRecordByData('settings', 'key', 'jeh_notification_recipients')
      } catch (_) {}

      if (!rec) {
        const col = app.findCollectionByNameOrId('settings')
        rec = new Record(col)
        rec.set('key', 'jeh_notification_recipients')
        rec.set('value', 'comercial@huram.com.br')
        app.save(rec)
      } else {
        const val = (rec.getString('value') || '').trim()
        if (val.indexOf('@jetro.com.br') !== -1) {
          rec.set('value', val.replace(/@jetro\.com\.br/g, '@huram.com.br'))
          app.save(rec)
        }
      }
    } catch (e1) {
      console.log('0399 huram email domain: erro em jeh_notification_recipients:', e1)
    }

    // 2. Textos visíveis da Jeh que ainda citam "Jetro"
    const textSwaps = [
      { key: 'jeh_lead_source', from: 'Site Jetro', to: 'Site Huram' },
      {
        key: 'jeh_greeting_message',
        from: 'assistente virtual do Jetro',
        to: 'assistente virtual do Huram',
      },
      {
        key: 'jeh_greeting_message',
        from: 'bem-vindo(a) ao Jetro',
        to: 'bem-vindo(a) ao Huram',
      },
      {
        key: 'jeh_unanswered_default_message',
        from: 'outros módulos do Jetro',
        to: 'outros módulos do Huram',
      },
      { key: 'jeh_lgpd_notice', from: 'comercial do Jetro', to: 'comercial do Huram' },
    ]

    for (let i = 0; i < textSwaps.length; i++) {
      const item = textSwaps[i]
      try {
        let r = null
        try {
          r = app.findFirstRecordByData('settings', 'key', item.key)
        } catch (_) {}
        if (r) {
          const v = r.getString('value') || ''
          if (v.indexOf(item.from) !== -1) {
            r.set('value', v.split(item.from).join(item.to))
            app.save(r)
          }
        }
      } catch (e2) {
        console.log('0399 huram email domain: erro em settings ' + item.key + ':', e2)
      }
    }

    // 3. Remetente efetivo do PocketBase (settings meta)
    try {
      const meta = $app.settings().meta
      const addr = (meta.senderAddress || '').trim()
      if (addr.indexOf('@jetro.com.br') !== -1 || addr === '') {
        $app.settings().meta.senderAddress = 'no-reply@huram.com.br'
        $app.settings().meta.senderName = 'HURAM'
        $app.save($app.settings())
        console.log(
          '0399 huram email domain: meta senderAddress atualizado para no-reply@huram.com.br',
        )
      }
    } catch (e3) {
      console.log('0399 huram email domain: erro ao atualizar meta senderAddress:', e3)
    }
  },
  (app) => {
    // Down: volta os endereços de e-mail para @jetro.com.br (best effort).
    try {
      let rec = null
      try {
        rec = app.findFirstRecordByData('settings', 'key', 'jeh_notification_recipients')
      } catch (_) {}
      if (rec) {
        const val = (rec.getString('value') || '').trim()
        if (val.indexOf('@huram.com.br') !== -1) {
          rec.set('value', val.replace(/@huram\.com\.br/g, '@jetro.com.br'))
          app.save(rec)
        }
      }
    } catch (_) {}

    try {
      const meta = $app.settings().meta
      const addr = (meta.senderAddress || '').trim()
      if (addr.indexOf('@huram.com.br') !== -1) {
        $app.settings().meta.senderAddress = 'no-reply@jetro.com.br'
        $app.save($app.settings())
      }
    } catch (_) {}
  },
)
