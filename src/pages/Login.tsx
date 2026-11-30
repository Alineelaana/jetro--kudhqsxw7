import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuth } from '@/hooks/use-auth'
import { type FieldErrors } from '@/lib/pocketbase/errors'
import { Lock, Search, AlertCircle, Loader2, Eye, EyeOff, Clock, Building2 } from 'lucide-react'
import { MfaVerifyScreen } from '@/components/mfa-verify-screen'
import {
  useBrand,
  getFileUrl,
  resolveOfficialLogoFallback,
  type EmpresaBrand,
} from '@/hooks/use-brand'
import { HURAM_PALETTE } from '@/lib/brand-assets'

// Logomarca oficial HURAM (anexada pelo usuário)
import logoHuram from '@/assets/logo-huram-em-verde-e-dourado-1-6c1c1.png'

// Persistência "Lembrar login neste computador": empresa + usuário, NUNCA senha
const REMEMBER_LOGIN_KEY = 'huram_login_lembrado'

interface RememberedLogin {
  empresaId: string
  empresaNome: string
  username: string
}

function loadRememberedLogin(): RememberedLogin | null {
  try {
    const raw = localStorage.getItem(REMEMBER_LOGIN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<RememberedLogin>
    if (!parsed || !parsed.username) return null
    return {
      empresaId: parsed.empresaId || '',
      empresaNome: parsed.empresaNome || '',
      username: parsed.username,
    }
  } catch {
    return null
  }
}

function saveRememberedLogin(data: RememberedLogin | null) {
  try {
    if (!data) {
      localStorage.removeItem(REMEMBER_LOGIN_KEY)
      return
    }
    localStorage.setItem(REMEMBER_LOGIN_KEY, JSON.stringify(data))
  } catch {
    // localStorage indisponível: ignora silenciosamente
  }
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** Resolve a empresa digitada por nome/nome fantasia/razão social/marca/código */
export function resolverEmpresaPorTexto(
  termo: string,
  empresas: EmpresaBrand[],
): EmpresaBrand | null {
  const t = normalizeText(termo)
  if (!t || !empresas.length) return null
  const campos = (e: EmpresaBrand) =>
    [e.name, e.nome_fantasia, e.razao_social, e.marca_nome_exibicao, e.code].filter(
      (f): f is string => !!f && !!f.trim(),
    )
  const exata = empresas.find((e) => campos(e).some((f) => normalizeText(f) === t))
  if (exata) return exata
  return empresas.find((e) => campos(e).some((f) => normalizeText(f).includes(t))) || null
}

/** Logo REDONDA da empresa (print 2): upload > fallback oficial > iniciais sobre a cor da marca */
function EmpresaLogoCircle({ empresa }: { empresa: EmpresaBrand | null }) {
  const corFundo = empresa?.marca_cor_primaria?.trim() || HURAM_PALETTE.green
  if (!empresa) {
    return (
      <div
        className="w-14 h-14 rounded-full flex items-center justify-center border-2 border-[#C69B45]/50 bg-[#063D30]/5"
        aria-hidden="true"
      >
        <Building2 className="w-6 h-6 text-[#063D30]/40" />
      </div>
    )
  }
  const logoFile = empresa.marca_logo || empresa.logo
  const uploadedUrl = logoFile ? getFileUrl('empresas', empresa.id, logoFile) : ''
  const officialUrl = resolveOfficialLogoFallback(empresa)
  const logoSrc = uploadedUrl || officialUrl
  if (logoSrc) {
    return (
      <img
        src={logoSrc}
        alt={`Logomarca de ${empresa.name}`}
        width={56}
        height={56}
        className="w-14 h-14 rounded-full object-cover object-center border-2 border-[#C69B45] shadow-md bg-white"
        loading="eager"
      />
    )
  }
  const nome =
    empresa.marca_nome_exibicao?.trim() || empresa.nome_fantasia?.trim() || empresa.name || '?'
  const iniciais = nome
    .split(/\s+/)
    .filter((p) => /^[a-zA-ZÀ-ÿ0-9]/.test(p))
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
  return (
    <div
      className="w-14 h-14 rounded-full flex items-center justify-center border-2 border-[#C69B45] shadow-md text-white font-bold text-lg select-none"
      style={{ backgroundColor: corFundo }}
      aria-label={`Logomarca de ${nome} (iniciais)`}
      role="img"
    >
      {iniciais || '?'}
    </div>
  )
}

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isAuthenticated, loading, mfaRequired, mfaLoginVerify, mfaCancel } = useAuth()
  const { empresasDisponiveis, setEmpresaAtivaId } = useBrand()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [empresaInput, setEmpresaInput] = useState('')
  const [empresaResolvida, setEmpresaResolvida] = useState<EmpresaBrand | null>(null)
  const [empresaNaoEncontrada, setEmpresaNaoEncontrada] = useState(false)
  const [lembrarLogin, setLembrarLogin] = useState(false)
  const [error, setError] = useState('')
  const [inactivityNotice, setInactivityNotice] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)

  // Pré-preenchimento do "lembrar login" (empresa + usuário, nunca senha)
  useEffect(() => {
    const saved = loadRememberedLogin()
    if (!saved) return
    setUsername(saved.username)
    setLembrarLogin(true)
    if (saved.empresaNome) setEmpresaInput(saved.empresaNome)
  }, [])

  // Quando a lista de empresas carregar, resolve a empresa salva pelo id
  useEffect(() => {
    const saved = loadRememberedLogin()
    if (!saved?.empresaId || !empresasDisponiveis.length) return
    const encontrada = empresasDisponiveis.find((e) => e.id === saved.empresaId)
    if (encontrada) setEmpresaResolvida(encontrada)
  }, [empresasDisponiveis])

  // Captura mensagem de inatividade se redirecionado pelo InactivityTracker
  useEffect(() => {
    const state = location.state as { inactivityMessage?: string } | null
    if (state?.inactivityMessage) {
      setInactivityNotice(state.inactivityMessage)
      window.history.replaceState({}, document.title)
    }
  }, [location.state])

  // Redirecionamento pós-login
  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate('/admin', { replace: true })
    }
  }, [isAuthenticated, loading, navigate])

  const clearErrors = () => {
    if (error) setError('')
    if (Object.keys(fieldErrors).length > 0) setFieldErrors({})
  }

  /** Ação da lupa: carrega a logo redonda da empresa digitada */
  const handleBuscarEmpresa = () => {
    const encontrada = resolverEmpresaPorTexto(empresaInput, empresasDisponiveis)
    setEmpresaResolvida(encontrada)
    setEmpresaNaoEncontrada(!!empresaInput.trim() && !encontrada)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password.trim()) {
      setError('Preencha usuário e senha.')
      setFieldErrors({})
      return
    }
    // Empresa digitada (opcional): resolve por texto e aplica o gate de vínculo no login()
    const empresaFinal = empresaInput.trim()
      ? empresaResolvida &&
        normalizeText(empresaInput) ===
          normalizeText(
            empresaResolvida.marca_nome_exibicao ||
              empresaResolvida.nome_fantasia ||
              empresaResolvida.name,
          )
        ? empresaResolvida
        : resolverEmpresaPorTexto(empresaInput, empresasDisponiveis)
      : null
    if (empresaInput.trim() && !empresaFinal) {
      setError('Empresa não encontrada. Verifique o nome digitado ou clique na lupa.')
      return
    }
    setSubmitting(true)
    setError('')
    setFieldErrors({})
    const { error: loginError, fieldErrors: fErrors } = await login(
      username.trim(),
      password,
      null,
      empresaFinal?.id || null,
    )
    setSubmitting(false)
    if (loginError) {
      setError(loginError)
      setFieldErrors(fErrors || {})
      return
    }
    // Multiempresa: a empresa digitada entra como empresa ATIVA da sessão
    // (trocas posteriores continuam pelo trocador do shell via empresaAtivaId)
    if (empresaFinal) {
      setEmpresaAtivaId(empresaFinal.id)
    }
    // "Lembrar login": grava empresa + usuário (NUNCA a senha)
    saveRememberedLogin(
      lembrarLogin
        ? {
            empresaId: empresaFinal?.id || '',
            empresaNome: empresaFinal
              ? empresaFinal.marca_nome_exibicao || empresaFinal.nome_fantasia || empresaFinal.name
              : '',
            username: username.trim(),
          }
        : null,
    )
    navigate('/admin')
  }

  const hasFieldError = !!fieldErrors.email || !!fieldErrors.username || !!fieldErrors.password

  const empresasSugestoes = useMemo(() => {
    return empresasDisponiveis
      .filter((e) => e.active !== false)
      .map((e) => e.marca_nome_exibicao || e.nome_fantasia || e.name)
      .filter((n, i, arr) => !!n && arr.indexOf(n) === i)
  }, [empresasDisponiveis])

  if (mfaRequired) {
    return (
      <div className="min-h-dvh bg-[#063D30] flex items-center justify-center p-4">
        <MfaVerifyScreen onVerify={mfaLoginVerify} onCancel={mfaCancel} />
      </div>
    )
  }

  return (
    <div className="min-h-dvh w-full flex flex-col bg-white">
      {/* Linha principal: painel verde + card (o rodapé fica FORA desta linha,
          senão em lg:flex-row ele vira uma terceira coluna no topo direito) */}
      <div className="flex flex-col lg:flex-row flex-1">
        {/* ==========================================================
          PAINEL ESQUERDO — IDENTIDADE HURAM (verde/dourado)
          ========================================================== */}
        <aside className="relative w-full lg:w-[45%] xl:w-[42%] min-h-[240px] lg:min-h-dvh flex flex-col items-center justify-center px-8 py-10 overflow-hidden bg-[#063D30]">
          {/* Brilhos decorativos sutis em dourado */}
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              background:
                'radial-gradient(ellipse 90% 60% at 50% 0%, rgba(198,155,69,0.22) 0%, transparent 60%), radial-gradient(ellipse 80% 50% at 50% 100%, rgba(17,107,80,0.55) 0%, transparent 65%)',
            }}
          />
          <div className="relative z-10 flex flex-col items-center text-center max-w-md">
            <img
              src={logoHuram}
              alt="HURAM — Sistema Inteligente de Gestão"
              width={280}
              height={112}
              className="w-auto h-20 sm:h-24 max-w-[260px] object-contain"
              style={{ filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.35))' }}
              loading="eager"
            />
            <p className="mt-5 text-[#C69B45] font-serif font-bold uppercase tracking-[0.22em] text-xs sm:text-sm">
              Sistema Inteligente de Gestão
            </p>
            <div
              className="mt-4 h-[2px] w-40 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, rgba(198,155,69,0) 0%, rgba(198,155,69,0.9) 50%, rgba(198,155,69,0) 100%)',
              }}
            />
            <p className="mt-6 text-white/70 text-xs sm:text-sm leading-relaxed">
              Gestão comercial, fiscal, financeira, logística e industrial em um único ambiente
              multiempresa.
            </p>
          </div>
        </aside>

        {/* ==========================================================
          PAINEL DIREITO — CARD BRANCO DE LOGIN
          ========================================================== */}
        <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8 lg:py-6 bg-white">
          <div className="w-full max-w-md">
            <div className="rounded-2xl border border-[#063D30]/12 bg-white p-6 sm:p-8 shadow-[0_18px_50px_rgba(6,61,48,0.10)]">
              <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#063D30] text-center">
                Bem-vindo ao Huram
              </h1>
              <p className="mt-1.5 text-center text-xs sm:text-sm text-[#063D30]/70">
                Informe a empresa, o usuário e a senha para acessar
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {/* Campo: EMPRESA (com lupa de busca da logo) */}
                <div className="space-y-1.5 text-left">
                  <Label htmlFor="login-empresa" className="text-sm font-semibold text-[#063D30]">
                    Empresa
                  </Label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#063D30]/50 pointer-events-none" />
                      <Input
                        id="login-empresa"
                        type="text"
                        list="login-empresas-opcoes"
                        value={empresaInput}
                        onChange={(e) => {
                          setEmpresaInput(e.target.value)
                          setEmpresaNaoEncontrada(false)
                          clearErrors()
                        }}
                        placeholder="Digite a empresa que deseja acessar"
                        className="pl-10 h-11 rounded-xl border-[#063D30]/25 text-[#063D30] placeholder:text-[#063D30]/40 focus-visible:border-[#C69B45] focus-visible:ring-[#C69B45]/30"
                        autoComplete="off"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleBuscarEmpresa}
                      className="shrink-0 h-11 w-11 rounded-xl flex items-center justify-center text-white bg-[#063D30] hover:bg-[#116B50] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B45]"
                      aria-label="Buscar logo da empresa digitada"
                      title="Buscar empresa"
                    >
                      <Search className="w-4.5 h-4.5" />
                    </button>
                  </div>
                  <datalist id="login-empresas-opcoes">
                    {empresasSugestoes.map((nome) => (
                      <option key={nome} value={nome} />
                    ))}
                  </datalist>

                  {/* Logo REDONDA da empresa abaixo do campo (exibida ao clicar na lupa) */}
                  {(empresaResolvida || empresaNaoEncontrada) && (
                    <div className="flex items-center gap-3 pt-2 pl-1">
                      <EmpresaLogoCircle empresa={empresaResolvida} />
                      <div className="min-w-0">
                        {empresaResolvida ? (
                          <>
                            <p className="text-sm font-semibold text-[#063D30] truncate">
                              {empresaResolvida.marca_nome_exibicao ||
                                empresaResolvida.nome_fantasia ||
                                empresaResolvida.name}
                            </p>
                            <p className="text-xs text-[#063D30]/60 truncate">
                              {empresaResolvida.razao_social || empresaResolvida.name}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-red-700 font-medium">
                            Empresa não encontrada. Verifique o nome digitado.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Campo: USUÁRIO */}
                <div className="space-y-1.5 text-left">
                  <Label htmlFor="login-username" className="text-sm font-semibold text-[#063D30]">
                    Usuário
                  </Label>
                  <Input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value)
                      clearErrors()
                    }}
                    placeholder="Digite seu usuário ou e-mail"
                    className="h-11 rounded-xl border-[#063D30]/25 text-[#063D30] placeholder:text-[#063D30]/40 focus-visible:border-[#C69B45] focus-visible:ring-[#C69B45]/30"
                    autoComplete="username"
                  />
                  {(fieldErrors.email || fieldErrors.username) && (
                    <p className="text-xs text-red-600 font-medium pl-1">
                      {fieldErrors.email || fieldErrors.username}
                    </p>
                  )}
                </div>

                {/* Campo: SENHA */}
                <div className="space-y-1.5 text-left">
                  <Label htmlFor="login-password" className="text-sm font-semibold text-[#063D30]">
                    Senha
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#063D30]/50 pointer-events-none" />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        clearErrors()
                      }}
                      placeholder="Digite sua senha"
                      className="pl-10 pr-10 h-11 rounded-xl border-[#063D30]/25 text-[#063D30] placeholder:text-[#063D30]/40 focus-visible:border-[#C69B45] focus-visible:ring-[#C69B45]/30"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#063D30]/55 hover:text-[#063D30] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C69B45]"
                      aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-xs text-red-600 font-medium pl-1">{fieldErrors.password}</p>
                  )}
                </div>

                {/* Lembrar login neste computador (empresa + usuário, nunca a senha) */}
                <label
                  htmlFor="login-lembrar"
                  className="flex items-center gap-2.5 cursor-pointer select-none py-0.5"
                >
                  <Checkbox
                    id="login-lembrar"
                    checked={lembrarLogin}
                    onCheckedChange={(checked) => setLembrarLogin(checked === true)}
                    className="border-[#063D30]/40 data-[state=checked]:bg-[#063D30] data-[state=checked]:border-[#063D30]"
                  />
                  <span className="text-sm text-[#063D30]/80">
                    Lembrar meu acesso neste computador
                  </span>
                </label>

                {/* Aviso de inatividade */}
                {inactivityNotice && (
                  <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 rounded-xl p-3 border border-amber-300">
                    <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#C69B45]" />
                    <span className="leading-relaxed font-medium">{inactivityNotice}</span>
                  </div>
                )}

                {/* Erro geral */}
                {error && !hasFieldError && (
                  <div
                    className="flex items-start gap-2 text-xs text-red-700 bg-red-50 rounded-xl p-3 border border-red-300"
                    role="alert"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                    <span className="font-medium">{error}</span>
                  </div>
                )}

                {/* Botão Entrar */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-xl font-bold text-sm text-white bg-[#063D30] hover:bg-[#116B50] transition-colors shadow-[0_8px_20px_rgba(6,61,48,0.25)] disabled:opacity-70 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B45] focus-visible:ring-offset-2 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Entrando...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Entrar</span>
                    </>
                  )}
                </button>

                {/* Rodapé do card — mensagem literal do briefing */}
                <p className="pt-3 border-t border-[#063D30]/10 text-center text-[11px] text-[#063D30]/60">
                  Acesso protegido pelo backend Huram. Nunca compartilhe sua senha.
                </p>
              </form>
            </div>
          </div>
        </main>
      </div>

      {/* Rodapé da página — textos literais do briefing (sempre embaixo) */}
      <footer className="w-full px-4 py-3 text-center bg-white border-t border-[#063D30]/10">
        <p className="text-[11px] text-[#063D30]/70">
          © 2026 Huram — Sistema Inteligente de Gestão.
        </p>
        <p className="mt-0.5 text-[10px] text-[#063D30]/50">
          Site criado e gerenciado por{' '}
          <a
            href="https://saftecnologiaegestao.com.br/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#063D30] underline decoration-[#C69B45] underline-offset-2 hover:text-[#116B50] transition-colors"
          >
            SAF TECNOLOGIA E GESTAO LTDA — CNPJ 65.768.215/0001-00
          </a>
        </p>
      </footer>
    </div>
  )
}
