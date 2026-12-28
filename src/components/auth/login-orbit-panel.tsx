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
  type LucideIcon,
} from 'lucide-react'
import logoHuram from '@/assets/logo-huram-em-verde-e-dourado-1-6c1c1.png'

interface OrbitItem {
  label: string
  icon: LucideIcon
}

/**
 * Principais funcionalidades do ERP Huram (mesmos módulos do menu lateral).
 * Oito chips = 8 posições no anel, uma a cada 45°, sem sobreposição.
 * Ordem alternada por comprimento de rótulo para distribuir os textos
 * com equilíbrio visual no anel.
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
]

/** Ângulo (em graus) de cada chip no anel — 8 posições a 45° */
const angleFor = (i: number, total: number) => (360 / total) * i

/**
 * Painel direito da tela de login: fundo verde da identidade Huram, logo
 * CENTRALIZADA no meio do anel e 8 chips girando em volta dele.
 *
 * Geometria (à prova de amontoado): cada chip vive num slot `orbita-slot-login`
 * — uma linha fina do TOPO do palco até o CENTRO do anel, com
 * transform-origin no centro — girado em i*45°. O raio é literalmente a
 * metade do palco (escala com ele), nunca uma porcentagem de translateY
 * resolvida contra o próprio elemento (o bug anterior: wrapper h-0 +
 * translateY(%) = deslocamento zero = os 8 chips empilhados sobre a logo).
 * O chip é recentralizado no ponto do anel pela âncora e mantém o texto na
 * horizontal graças a rotate(-ang) estático + contra-rotação animada em
 * sincronia com o anel (mesma duração/curva).
 *
 * Interação: hover na área ou foco num chip PAUSA a rotação via
 * animation-play-state (sem salto de posição) e destaca o chip.
 * prefers-reduced-motion: rotação desligada (chips estáticos e legíveis).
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

      {/* Palco da órbita: quadrado responsivo, o anel nunca vaza do painel.
          Hover na área pausa a rotação (variável CSS + play-state). */}
      <div
        className="relative z-10 mt-6 mb-2 w-[min(88vw,400px)] lg:w-[min(64%,520px)] aspect-square"
        style={{ ['--orbita-girando' as string]: girando ? 'running' : 'paused' }}
        onMouseEnter={() => setPausado(true)}
        onMouseLeave={() => setPausado(false)}
      >
        {/* Trilhos concêntricos (o externo é a trilha real dos chips: raio
            40% do palco = inset 10%; slot alcança 50% e o chip é centrado nele) */}
        <div
          className="pointer-events-none absolute inset-[10%] rounded-full border border-[#C69B45]/25"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-[30%] rounded-full border border-[#C69B45]/15"
          aria-hidden="true"
        />

        {/* Anel giratório (div absoluta que cobre o palco e gira em torno do
            próprio centro). A classe de animação fica SEMPRE presente —
            removê-la reiniciaria a rotação do zero e os chips saltariam de
            lugar no hover. A pausa é só via animation-play-state
            (variável --orbita-girando herdada do palco). */}
        <div
          className={`absolute inset-0 ${reduzido ? '' : 'animate-orbita-login'}`}
          style={{ animationPlayState: girando ? 'running' : 'paused' }}
        >
          {ORBIT_ITEMS.map((item, i) => {
            const ang = angleFor(i, total)
            const Icon = item.icon
            return (
              // Slot: linha do topo até o centro do anel, girada em i*45°.
              // transform-origin "bottom center" = o centro do anel.
              <div
                key={item.label}
                className="orbita-slot-login"
                style={{ transform: `rotate(${ang}deg)` }}
              >
                {/* Âncora: centraliza o chip no ponto do anel e desfaz
                    estaticamente a rotação do slot (rotate(-ang)) */}
                <div
                  className="orbita-anchor-login"
                  style={{ transform: `translate(-50%, -50%) rotate(${-ang}deg)` }}
                >
                  {/* Contra-rotação sincronizada: texto sempre horizontal */}
                  <div className="orbita-counter-login">
                    <div
                      tabIndex={0}
                      role="listitem"
                      aria-label={item.label}
                      onFocus={() => setPausado(true)}
                      onBlur={() => setPausado(false)}
                      className="orbita-chip-login group/chip flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-2 text-center transition-[background,border-color,box-shadow,transform] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B45] focus-visible:ring-offset-2 focus-visible:ring-offset-[#063D30] w-[92px] sm:w-[108px]"
                    >
                      <Icon
                        className="w-4.5 h-4.5 text-[#C69B45] transition-transform duration-200 group-hover/chip:scale-110 group-focus-visible/chip:scale-110"
                        aria-hidden="true"
                      />
                      <span className="text-[10px] sm:text-[11px] font-semibold leading-tight text-white">
                        {item.label}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Núcleo: logo do Huram CENTRALIZADA no meio do anel */}
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="rounded-full bg-white/10 backdrop-blur-sm p-4 sm:p-6 border border-[#C69B45]/40 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
            <img
              src={logoHuram}
              alt="HURAM — Sistema Inteligente de Gestão"
              width={200}
              height={80}
              className="w-auto h-14 sm:h-16 lg:h-20 max-w-[200px] object-contain"
              style={{ filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.35))' }}
              loading="eager"
              fetchPriority="high"
            />
          </div>
        </div>
      </div>

      {/* Respiro inferior do painel (a frase institucional vive no lado esquerdo) */}
      <div className="pb-8" aria-hidden="true" />
    </aside>
  )
}

export default LoginOrbitPanel
