import { useState, useEffect, useCallback, useMemo } from 'react'
import { Sparkles, Calendar as CalendarIcon, MessageSquare } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { JetroCalendar } from '@/components/jetro-agenda/jetro-calendar'
import { useJetroOnline } from '@/hooks/use-jetro-online'
import { useUserPreferences } from '@/hooks/use-user-preferences'
import { useBrand, shadeHexColor } from '@/hooks/use-brand'
import { HURAM_PALETTE } from '@/lib/brand-assets'
import pb from '@/lib/pocketbase/client'
import {
  getSaudacaoAtual,
  formatarSaudacaoCompleta,
  extrairPrimeiroNome,
  getMsAteProximaVirada,
  resolveSafeTimeZone,
  type SaudacaoInfo,
} from '@/lib/jetro-greeting'

export function IntelligentHomeScreen() {
  const { user } = useAuth()
  const { setIsFloatingOpen } = useJetroOnline()
  const { preferences } = useUserPreferences()
  const { brand } = useBrand()

  // Extrair fuso, nome e avatar do usuário autenticado (da mesma fonte de dados do perfil)
  const userRecord = user as
    | {
        id?: string
        name?: string
        email?: string
        avatar?: string
        fuso_horario?: string
        timezone?: string
        updated?: string
      }
    | null
    | undefined

  const currentUserId = userRecord?.id ? String(userRecord.id) : ''
  const [avatarFileName, setAvatarFileName] = useState<string>(() => userRecord?.avatar || '')
  const [avatarVersion, setAvatarVersion] = useState<number>(Date.now())

  // Sincroniza quando o objeto user no contexto de autenticação mudar
  useEffect(() => {
    if (userRecord?.avatar !== undefined) {
      setAvatarFileName(userRecord.avatar || '')
    }
  }, [userRecord?.avatar])

  // Revalida dados do usuário no PocketBase ao focar a aba ou retornar à tela
  const revalidarPerfilUsuario = useCallback(async () => {
    if (!currentUserId) return
    try {
      const fresh = await pb.collection('users').getOne(currentUserId, { requestKey: null })
      if (fresh) {
        if (fresh.avatar !== avatarFileName) {
          setAvatarFileName((fresh.avatar as string) || '')
        }
        setAvatarVersion(Date.now())
      }
    } catch {
      /* ignore gracefully */
    }
  }, [currentUserId, avatarFileName])

  // Reavalia ao focar ou ao visibilidade da página mudar
  useEffect(() => {
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        revalidarPerfilUsuario()
      }
    }
    window.addEventListener('focus', handleFocusOrVisible)
    document.addEventListener('visibilitychange', handleFocusOrVisible)
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible)
      document.removeEventListener('visibilitychange', handleFocusOrVisible)
    }
  }, [revalidarPerfilUsuario])

  // URL da foto de perfil: gerada de forma segura pelo cliente PocketBase oficial
  const avatarUrl = useMemo(() => {
    if (!currentUserId || !avatarFileName) return ''
    try {
      // Usa pb.files.getUrl ou constrói via API padrão do PocketBase
      const base = pb.files.getUrl(
        { id: currentUserId, collectionName: 'users' } as any,
        avatarFileName,
      )
      // Adiciona versão de cache para refletir trocas recentes
      return `${base}?v=${avatarVersion}`
    } catch {
      const pbUrl = import.meta.env.VITE_POCKETBASE_URL || ''
      return `${pbUrl}/api/files/users/${currentUserId}/${avatarFileName}?v=${avatarVersion}`
    }
  }, [currentUserId, avatarFileName, avatarVersion])

  // Iniciais do usuário para o fallback elegante
  const userInitials = useMemo(() => {
    const fullName = (userRecord?.name || '').trim()
    if (fullName) {
      const parts = fullName.split(/\s+/).filter(Boolean)
      if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase()
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    const email = (userRecord?.email || '').trim()
    if (email) return email.substring(0, 2).toUpperCase()
    return 'JT'
  }, [userRecord?.name, userRecord?.email])

  const userTimeZone = userRecord?.fuso_horario || userRecord?.timezone || null
  const safeTimeZone = useMemo(() => resolveSafeTimeZone(userTimeZone), [userTimeZone])

  // Primeiro nome real extraído do cadastro — nunca fixo ou fictício
  const primeiroNome = useMemo(() => {
    return extrairPrimeiroNome(userRecord?.name, userRecord?.email)
  }, [userRecord?.name, userRecord?.email])

  // Estado da saudação dinâmica (calculada exclusivamente no fuso do cliente, nunca no servidor)
  const [saudacaoInfo, setSaudacaoInfo] = useState<SaudacaoInfo>(() => {
    return getSaudacaoAtual(safeTimeZone)
  })

  // Função para reavaliar a saudação
  const atualizarSaudacao = useCallback(() => {
    setSaudacaoInfo(getSaudacaoAtual(safeTimeZone))
  }, [safeTimeZone])

  // Efeito 1: Reavaliar ao acessar a tela, ao retornar à aba (visibilitychange) e na virada de período
  useEffect(() => {
    atualizarSaudacao()

    // 1. Ouvinte ao retornar à aba (visibilitychange)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        atualizarSaudacao()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // 2. Timer na virada de período inteligente (05:00, 12:00 ou 18:00)
    let timerId: ReturnType<typeof setTimeout> | undefined

    const scheduleNextTransition = () => {
      const ms = getMsAteProximaVirada(safeTimeZone)
      timerId = setTimeout(() => {
        atualizarSaudacao()
        scheduleNextTransition()
      }, ms)
    }

    scheduleNextTransition()

    // 3. Checagem periódica a cada 30 segundos como salvaguarda (sem necessidade de F5)
    const backupInterval = setInterval(() => {
      atualizarSaudacao()
    }, 30000)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (timerId) clearTimeout(timerId)
      clearInterval(backupInterval)
    }
  }, [safeTimeZone, atualizarSaudacao])

  // Saudação formatada: "Bom dia, Carlos! ☀️"
  const fraseSaudacao = useMemo(() => {
    return formatarSaudacaoCompleta(saudacaoInfo.saudacao, primeiroNome, saudacaoInfo.icone)
  }, [saudacaoInfo, primeiroNome])

  // Cores dinâmicas da marca ativa (mesmas que pintam o cabeçalho/topbar)
  // Gran Romano -> marrom #4A2E1B + dourado #C69B45
  // Dec Eldorado -> azul royal #003DA5 + dourado #D4AF37
  // Padrão HURAM -> verde #063D30 + dourado #C69B45
  const corPrimaria = brand.corPrimaria || HURAM_PALETTE.green
  const corSecundaria = brand.corSecundaria || HURAM_PALETTE.gold
  const corComplementar = brand.corComplementar || HURAM_PALETTE.emerald

  // Variações cromáticas para profundidade do gradiente do banner
  const bannerDarkShade = useMemo(() => shadeHexColor(corPrimaria, -0.35), [corPrimaria])
  const bannerMidShade = useMemo(() => shadeHexColor(corPrimaria, 0.12), [corPrimaria])
  const buttonHoverShade = useMemo(() => shadeHexColor(corPrimaria, -0.2), [corPrimaria])

  // Nome institucional exibido na badge
  const bannerBrandLabel = brand.nomeExibicao
    ? `${brand.nomeExibicao} — Sistema Inteligente de Gestão`
    : 'HURAM — Sistema Inteligente de Gestão'

  // Respeita preferência de redução de animações da Central de Personalização
  const animClasses =
    preferences.reducedMotion || !preferences.animationsEnabled ? '' : 'transition-all duration-300'

  return (
    <div
      className="flex flex-col min-h-full p-3 sm:p-5 lg:p-8 max-w-7xl mx-auto w-full pb-12 space-y-6"
      data-tour-id="admin-home-header"
    >
      {/* ==================================================================== */}
      {/* BANNER DE SAUDAÇÃO — IDENTIDADE DA EMPRESA ATIVA, ACABAMENTO PREMIUM  */}
      {/* Hierarquia tipográfica, dourado como acento, respiro generoso         */}
      {/* ==================================================================== */}
      <section
        className={`relative overflow-hidden rounded-2xl shadow-lg ${animClasses}`}
        style={{
          background: `linear-gradient(120deg, ${bannerDarkShade} 0%, ${corPrimaria} 55%, ${bannerMidShade} 100%)`,
        }}
        data-tour-id="admin-home-welcome"
      >
        {/* Textura luminosa discreta baseada na paleta da empresa ativa */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: corSecundaria }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -bottom-20 h-56 w-56 rounded-full blur-3xl opacity-15"
          style={{ backgroundColor: corComplementar || bannerMidShade }}
        />
        {/* Filete superior dourado — acabamento de peça gráfica premium */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
          style={{
            background: `linear-gradient(to right, transparent 0%, ${corSecundaria} 30%, ${corSecundaria} 70%, transparent 100%)`,
            opacity: 0.85,
          }}
        />

        <div className="relative px-6 py-7 sm:px-8 sm:py-8 lg:px-10 lg:py-9">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            {/* Bloco de Saudação */}
            <div className="space-y-3 max-w-3xl">
              {/* Badge institucional discreta na cor secundária da empresa ativa */}
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold tracking-[0.14em] uppercase"
                style={{
                  backgroundColor: `${corSecundaria}1F`,
                  color: corSecundaria,
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: `${corSecundaria}55`,
                }}
              >
                <Sparkles className="w-3 h-3" style={{ color: corSecundaria }} />
                <span>{bannerBrandLabel}</span>
              </div>

              {/* Saudação principal em destaque, integrada à foto de perfil */}
              <div className="flex items-center gap-4 sm:gap-5 pt-1.5">
                <Avatar
                  className="w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-full shrink-0"
                  style={{
                    backgroundColor: bannerDarkShade,
                    boxShadow: `0 0 0 2px ${corSecundaria}66, 0 8px 24px rgba(0, 0, 0, 0.35)`,
                  }}
                >
                  {avatarUrl ? (
                    <AvatarImage
                      src={avatarUrl}
                      alt={userRecord?.name || 'Foto de Perfil'}
                      className="object-cover w-full h-full rounded-full"
                    />
                  ) : null}
                  <AvatarFallback
                    className="font-bold text-sm sm:text-base lg:text-lg tracking-wider"
                    style={{
                      background: `linear-gradient(135deg, ${corPrimaria} 0%, ${bannerDarkShade} 100%)`,
                      color: corSecundaria,
                    }}
                  >
                    {userInitials}
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1">
                  <p
                    className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] mb-1"
                    style={{ color: `${corSecundaria}CC` }}
                  >
                    {saudacaoInfo.saudacao}
                  </p>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
                    {fraseSaudacao}
                  </h1>
                </div>
              </div>

              {/* Convite contextual — orientação única e discreta (sem frase longa de boas-vindas) */}
              <p className="text-white/85 text-xs sm:text-sm font-medium pt-1 max-w-xl leading-relaxed">
                Confira sua agenda corporativa abaixo e mantenha seus compromissos em dia.
              </p>
            </div>

            {/* Ação rápida para abrir o HURAM On-line lateral */}
            <div className="shrink-0 self-start lg:self-center">
              <Button
                type="button"
                onClick={() => setIsFloatingOpen(true)}
                className="text-white font-bold text-xs sm:text-sm px-5 py-3 rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer group"
                style={{
                  backgroundColor: `${corPrimaria}33`,
                  borderColor: `${corSecundaria}80`,
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  backdropFilter: 'blur(4px)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = `${corPrimaria}55`
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = `${corPrimaria}33`
                }}
                title="Abrir painel do HURAM On-line"
              >
                <MessageSquare
                  className="w-4 h-4 group-hover:scale-110 transition-transform"
                  style={{ color: corSecundaria }}
                />
                <span>Chamar HURAM On-line</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* CALENDÁRIO E AGENDA CORPORATIVA JETRO (WIDGET PREMIUM REFINADO)        */}
      {/* ==================================================================== */}
      <section className="w-full" data-tour-id="admin-home-agenda">
        <div className="mb-3 flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-block w-1 h-4 rounded-full"
              style={{ backgroundColor: corSecundaria }}
            />
            <CalendarIcon className="w-4 h-4" style={{ color: corPrimaria }} />
            <h2 className="text-sm sm:text-base font-bold uppercase tracking-[0.12em] text-foreground">
              Calendário e Agenda Corporativa
            </h2>
          </div>
          <p className="hidden md:block text-xs text-muted-foreground font-medium">
            Horário oficial de Brasília
          </p>
        </div>

        <JetroCalendar
          currentUser={
            user
              ? {
                  id: String(user.id || ''),
                  email: String(user.email || ''),
                  name: (user as { name?: string })?.name
                    ? String((user as { name?: string }).name)
                    : undefined,
                }
              : undefined
          }
        />
      </section>
    </div>
  )
}
