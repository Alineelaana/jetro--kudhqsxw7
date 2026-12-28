import { useEffect, useState } from 'react'
import {
  Factory,
  ShieldCheck,
  Brain,
  Megaphone,
  Bot,
  Boxes,
  Landmark,
  BarChart3,
  Truck,
  FileText,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import logoHuram from '@/assets/logo-huram-em-verde-e-dourado-1-6c1c1.png'

interface OrbitItem {
  label: string
  icon: LucideIcon
}

/**
 * Principais funcionalidades do ERP Huram (mesmos módulos do menu lateral).
 * Ordem escolhida para distribuir os chips de forma equilibrada no anel.
 */
const ORBIT_ITEMS: OrbitItem[] = [
  { label: 'Gestão Industrial', icon: Factory },
  { label: 'Segurança', icon: ShieldCheck },
  { label: 'Gestão Inteligente', icon: Brain },
  { label: 'Marketing Automatizado', icon: Megaphone },
  { label: 'Agentes de IA Nativos', icon: Bot },
  { label: 'ERP Inteligente', icon: Boxes },
  { label: 'Gestão Financeira', icon: Landmark },
  { label: 'Inteligência Comercial', icon: BarChart3 },
  { label: 'Logística', icon: Truck },
  { label: 'Fiscal', icon: FileText },
  { label: 'Comercial', icon: Users },
  { label: 'Manutenção', icon: Wrench },
]

/** Ângulo (em graus) de cada chip no anel */
const angleFor = (i: number, total: number) => (360 / total) * i

/**
 * Painel direito da tela de login (inspirado no print "pipeturbo"):
 * fundo verde da identidade Huram, logo no centro e um anel/órbita de
 * chips com as funcionalidades do sistema girando continuamente.
 * Interação: hover/foco num chip pausa a rotação e destaca o chip.
 * prefers-reduced-motion: a rotação fica desligada (chips estáticos).
 */
export function LoginOrbitPanel() {
  const [pausado, setPausado] = useState(false)
  const [reduzido, setReduzido] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduzido(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const girando = !pausado && !reduzido
  const total = ORBIT_ITEMS.length

  return (
    <aside
      aria-label="Destaques do ERP Huram"
      className="relative w-full lg:w-[55%] xl:w-[58%] min-h-[420px] lg:min-h-dvh flex flex-col items-center justify-center overflow-hidden bg-[#063D30] lg:border-l lg:border-[#C69B45]/25"
    >
      {/* Brilhos decorativos em dourado/verde (mesma linguagem do painel antigo) */}
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(198,155,69,0.18) 0%, transparent 60%), radial-gradient(ellipse 85% 55% at 50% 100%, rgba(17,107,80,0.5) 0%, transparent 65%)',
        }}
      />

      {/* Título do ambiente (acima da órbita) */}
      <div className="relative z-20 text-center px-6">
        <p className="text-[#C69B45] font-serif font-bold uppercase tracking-[0.22em] text-xs sm:text-sm">
          Tudo o que sua gestão precisa, em um só lugar.
        </p>
      </div>

      {/* Palco da órbita: quadrado responsivo, o anel nunca vaza do painel */}
      <div
        className="relative z-10 mt-6 mb-2 w-[min(88vw,560px)] lg:w-[min(80%,620px)] aspect-square"
        onMouseEnter={() => setPausado(true)}
        onMouseLeave={() => setPausado(false)}
      >
        {/* Trilhos concêntricos decorativos (guia visual do anel) */}
        <div
          className="pointer-events-none absolute inset-[6%] rounded-full border border-[#C69B45]/25"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-[28%] rounded-full border border-[#C69B45]/15"
          aria-hidden="true"
        />

        {/* Anel giratório dos chips */}
        <div className={`absolute inset-0 ${girando ? 'animate-orbita-login' : ''}`}>
          {ORBIT_ITEMS.map((item, i) => {
            const ang = angleFor(i, total)
            const Icon = item.icon
            return (
              <div
                key={item.label}
                className="absolute left-1/2 top-1/2 h-0 w-0"
                style={{
                  transform: `rotate(${ang}deg) translateY(calc(-1 * var(--orbita-raio-login)))`,
                }}
              >
                <div style={{ transform: `rotate(${-ang}deg) translate(-50%, -50%)` }}>
                  <div
                    tabIndex={0}
                    role="listitem"
                    aria-label={item.label}
                    className="orbita-chip-login group/chip flex flex-col items-center justify-center gap-1 rounded-2xl px-3 py-2.5 text-center transition-transform duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B45] focus-visible:ring-offset-2 focus-visible:ring-offset-[#063D30] hover:scale-110 focus-visible:scale-110 w-[104px] sm:w-[124px]"
                  >
                    <Icon
                      className="w-5 h-5 text-[#C69B45] transition-transform duration-200 group-hover/chip:scale-110 group-focus-visible/chip:scale-110"
                      aria-hidden="true"
                    />
                    <span className="text-[11px] sm:text-xs font-semibold leading-tight text-white">
                      {item.label}
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Núcleo: logo do Huram no centro do anel */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="rounded-full bg-white/10 backdrop-blur-sm p-4 sm:p-6 border border-[#C69B45]/40 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
            <img
              src={logoHuram}
              alt="HURAM — Sistema Inteligente de Gestão"
              width={200}
              height={80}
              className="w-auto h-16 sm:h-20 max-w-[220px] object-contain"
              style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.35))' }}
              loading="eager"
              fetchPriority="high"
            />
          </div>
        </div>
      </div>

      {/* Subtítulo discreto abaixo da órbita */}
      <p className="relative z-10 mt-4 pb-6 text-center text-white/70 text-xs sm:text-sm max-w-md px-6 leading-relaxed">
        Gestão inteligente com agentes de IA nativos conectando comercial, financeiro, fiscal,
        logística e indústria.
      </p>
    </aside>
  )
}

export default LoginOrbitPanel
