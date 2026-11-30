import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/use-auth'
import { type FieldErrors } from '@/lib/pocketbase/errors'
import {
  Building2,
  Mail,
  Lock,
  Search,
  X,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  Clock,
  ShieldCheck,
  Check,
} from 'lucide-react'
import { MfaVerifyScreen } from '@/components/mfa-verify-screen'
import {
  useBrand,
  getFileUrl,
  resolveOfficialLogoFallback,
  type EmpresaBrand,
} from '@/hooks/use-brand'
import { HURAM_PALETTE } from '@/lib/brand-assets'
import logoHuram from '@/assets/logo-huram-em-verde-e-dourado-1-6c1c1.png'

// "Lembrar login": persiste empresa + identificador do usuário (NUNCA a senha)
const REMEMBER_KEY = 'huram_remembered_login'

interface RememberedLogin {
  empresaId?: string
  empresaNome?: string
  identity?: string
}

function readRememberedLogin(): RememberedLogin | null {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as RememberedLogin
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

function writeRememberedLogin(next: RememberedLogin) {
  try {
    const current = readRememberedLogin() || {}
    localStorage.setItem(REMEMBER_KEY, JSON.stringify({ ...current, ...next }))
  } catch {
    /* localStorage indisponível: segue sem lembrar */
  }
}

function empresaDisplayName(e: EmpresaBrand): string {
  return (
    e.marca_nome_exibicao?.trim() ||
    e.nome_fantasia?.trim() ||
    e.name?.trim() ||
    e.razao_social?.trim() ||
    ''
  )
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export function LoginScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isAuthenticated, loading, mfaRequired, mfaLoginVerify, mfaCancel } = useAuth()
  const { loginBrand, setEmpresaAtivaId } = useBrand()
  const [empresaQuery, setEmpresaQuery] = useState('')
  const [selectedEmpresa, setSelectedEmpresa] = useState<EmpresaBrand | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [inactivityNotice, setInactivityNotice] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  // "Lembrar meu acesso": salva empresa + usuário no computador (NUNCA a senha)
  const [rememberMe, setRememberMe] = useState(true)
  const searchRef = useRef<HTMLDivElement | null>(null)

  // Captura mensagem de inatividade se redirecionado pelo InactivityTracker
  useEffect(() => {
    const state = location.state as { inactivityMessage?: string } | null
    if (state?.inactivityMessage) {
      setInactivityNotice(state.inactivityMessage)
      window.history.replaceState({}, document.title)
    }
  }, [location.state])

  // Redirecionamento pós-login respeitando permissões / obrigatoriedade de nova senha
  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate('/admin', { replace: true })
    }
  }, [isAuthenticated, loading, navigate])

  // Catálogo de empresas para o campo Empresa (mesma fonte usada no shell pós-login)
  const [empresas, setEmpresas] = useState<EmpresaBrand[]>([])
  useEffect(() => {
    let cancelled = false
    pbListEmpresas()
      .then((list) => {
        if (!cancelled) setEmpresas(list)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Pré-preenchimento pelo "Lembrar meu acesso" (empresa + usuário, nunca senha)
  useEffect(() => {
    const remembered = readRememberedLogin()
    if (!remembered) return
    setRememberMe(!!(remembered.identity || remembered.empresaId))
    if (remembered.identity && !username) setUsername(remembered.identity)
    if (remembered.empresaId && !selectedEmpresa) {
      const found = empresas.find((e) => e.id === remembered.empresaId) || null
      if (found) {
        setSelectedEmpresa(found)
        setEmpresaQuery(empresaDisplayName(found))
      } else if (remembered.empresaNome) {
        setEmpresaQuery(remembered.empresaNome)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresas])

  // Fecha a lista de busca ao clicar fora
  useEffect(() => {
    const onDocClick = (ev: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(ev.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const filteredEmpresas = useMemo(() => {
    const q = empresaQuery.trim().toLowerCase()
    const base = empresas.filter((e) => e.active !== false)
    if (!q) return base.slice(0, 8)
    return base
      .filter((e) => {
        const alvo =
          `${empresaDisplayName(e)} ${e.razao_social || ''} ${e.code || ''}`.toLowerCase()
        return alvo.includes(q)
      })
      .slice(0, 8)
  }, [empresas, empresaQuery])

  // Logo redonda da empresa: upload da própria empresa > fallback oficial front-end > iniciais
  const empresaLogoUrl = useMemo(() => {
    if (!selectedEmpresa) return ''
    const file = selectedEmpresa.marca_logo || selectedEmpresa.logo
    return (
      getFileUrl('empresas', selectedEmpresa.id, file) ||
      resolveOfficialLogoFallback(selectedEmpresa) ||
      ''
    )
  }, [selectedEmpresa])

  const esquecerLogin = (campos: Array<'empresaId' | 'empresaNome' | 'identity'>) => {
    try {
      const current = readRememberedLogin() || {}
      for (const campo of campos) delete current[campo]
      if (Object.keys(current).length === 0) {
        localStorage.removeItem(REMEMBER_KEY)
      } else {
        localStorage.setItem(REMEMBER_KEY, JSON.stringify(current))
      }
    } catch {
      /* segue sem lembrar */
    }
  }

  const handleSelectEmpresa = (empresa: EmpresaBrand) => {
    setSelectedEmpresa(empresa)
    setEmpresaQuery(empresaDisplayName(empresa))
    setSearchOpen(false)
    setError('')
    if (rememberMe) {
      writeRememberedLogin({ empresaId: empresa.id, empresaNome: empresaDisplayName(empresa) })
    } else {
      esquecerLogin(['empresaId', 'empresaNome'])
    }
  }

  const handleClearEmpresa = () => {
    setSelectedEmpresa(null)
    setEmpresaQuery('')
    setSearchOpen(false)
    esquecerLogin(['empresaId', 'empresaNome'])
  }

  const handleClearIdentity = () => {
    setUsername('')
    esquecerLogin(['identity'])
  }

  const clearErrors = () => {
    if (error) setError('')
    if (Object.keys(fieldErrors).length > 0) setFieldErrors({})
  }

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUsername(e.target.value)
    clearErrors()
    if (rememberMe) {
      writeRememberedLogin({ identity: e.target.value.trim() })
    } else {
      esquecerLogin(['identity'])
    }
  }

  const handleRememberMeChange = (checked: boolean) => {
    setRememberMe(checked)
    if (!checked) {
      esquecerLogin(['empresaId', 'empresaNome', 'identity'])
    } else {
      writeRememberedLogin({ identity: username.trim() })
      if (selectedEmpresa) {
        writeRememberedLogin({
          empresaId: selectedEmpresa.id,
          empresaNome: empresaDisplayName(selectedEmpresa),
        })
      }
    }
  }

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value)
    clearErrors()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedEmpresa) {
      setError('Selecione a empresa para entrar (digite o nome e toque na lupa).')
      return
    }
    if (!username.trim() || !password.trim()) {
      setError('Preencha todos os campos.')
      setFieldErrors({})
      return
    }
    setSubmitting(true)
    setError('')
    setFieldErrors({})
    // Vínculo usuário↔empresa validado no cliente (empresas_ids do record via
    // getCurrentUserTenant; SUP passa sempre); o login de usuários multiempresa
    // entra na empresa escolhida e a troca por outras empresas vinculadas
    // continua sendo feita dentro do sistema (empresaAtivaId).
    const { error: loginError, fieldErrors: fErrors } = await login(
      username.trim(),
      password,
      null,
      selectedEmpresa.id,
    )
    setSubmitting(false)
    if (loginError) {
      setError(loginError)
      setFieldErrors(fErrors || {})
    } else {
      // Entrar na empresa escolhida na tela de login; a troca por outras
      // empresas vinculadas continua sendo feita dentro do sistema.
      setEmpresaAtivaId(selectedEmpresa.id)
      navigate('/admin')
    }
  }

  const hasFieldError = !!fieldErrors.email || !!fieldErrors.username || !!fieldErrors.password

  if (mfaRequired) {
    return (
      <div className="min-h-dvh bg-white flex items-center justify-center p-4">
        <MfaVerifyScreen onVerify={mfaLoginVerify} onCancel={mfaCancel} />
      </div>
    )
  }

  // Preserva compatibilidade do hook useBrand
  void loginBrand

  return (
    <div className="min-h-dvh w-full flex flex-col bg-white text-[#063D30]">
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          {/* Coluna esquerda: logomarca do Huram */}
          <div className="flex flex-col items-center justify-center text-center">
            <img
              src={logoHuram}
              alt="HURAM"
              width={320}
              height={128}
              className="w-auto h-28 sm:h-36 lg:h-44 max-w-[80vw] object-contain"
              loading="eager"
            />
            <p className="mt-4 text-base sm:text-lg font-serif font-bold uppercase tracking-[0.18em] text-[#063D30]">
              Sistema Inteligente de Gestão
            </p>
            {/* Barras decorativas nas cores predominantes do Huram */}
            <div className="mt-5 flex items-center gap-3">
              <span className="h-1.5 w-14 rounded-full bg-[#063D30]" aria-hidden="true" />
              <span className="h-1.5 w-14 rounded-full bg-[#C69B45]" aria-hidden="true" />
              <span className="h-1.5 w-14 rounded-full bg-[#116B50]" aria-hidden="true" />
            </div>
          </div>

          {/* Coluna direita: card branco de acesso */}
          <div className="flex justify-center">
            <div className="w-full max-w-[460px] rounded-2xl bg-white p-6 sm:p-8 shadow-[0_18px_50px_rgba(6,61,48,0.14),0_4px_14px_rgba(0,0,0,0.06)] border border-[#063D30]/10">
              <h1 className="text-2xl sm:text-[28px] font-bold text-[#063D30] tracking-tight">
                Acesse sua conta
              </h1>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                {/* Empresa */}
                <div className="space-y-1.5">
                  <Label htmlFor="login-empresa" className="text-sm font-semibold text-[#063D30]">
                    Empresa
                  </Label>
                  <div className="relative" ref={searchRef}>
                    <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#063D30]/55 pointer-events-none" />
                    <Input
                      id="login-empresa"
                      type="text"
                      value={empresaQuery}
                      onChange={(e) => {
                        setEmpresaQuery(e.target.value)
                        setSearchOpen(true)
                        if (selectedEmpresa) setSelectedEmpresa(null)
                      }}
                      onFocus={() => setSearchOpen(true)}
                      placeholder="Digite o nome da empresa"
                      className="pl-10 pr-20 h-11 rounded-xl bg-white border-[#063D30]/25 text-[#063D30] placeholder:text-[#063D30]/45 focus-visible:border-[#063D30] focus-visible:ring-[#063D30]/20"
                      autoComplete="organization"
                      aria-autocomplete="list"
                      aria-expanded={searchOpen}
                      role="combobox"
                      aria-controls="login-empresa-listbox"
                    />
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {selectedEmpresa && (
                        <button
                          type="button"
                          onClick={handleClearEmpresa}
                          className="p-1.5 rounded-md text-[#063D30]/60 hover:text-[#063D30] hover:bg-[#063D30]/5 transition-colors focus-visible:ring-2 focus-visible:ring-[#063D30]/40"
                          aria-label="Limpar empresa"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSearchOpen((prev) => !prev)}
                        className="p-1.5 rounded-md text-[#063D30]/60 hover:text-[#063D30] hover:bg-[#063D30]/5 transition-colors focus-visible:ring-2 focus-visible:ring-[#063D30]/40"
                        aria-label="Buscar empresa"
                      >
                        <Search className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Lista de resultado da busca */}
                    {searchOpen && (
                      <div
                        id="login-empresa-listbox"
                        role="listbox"
                        className="absolute z-30 mt-1.5 w-full max-h-60 overflow-auto rounded-xl border border-[#063D30]/15 bg-white shadow-lg py-1"
                      >
                        {empresas.length === 0 && (
                          <p className="px-4 py-3 text-sm text-[#063D30]/60">
                            Carregando empresas…
                          </p>
                        )}
                        {empresas.length > 0 && filteredEmpresas.length === 0 && (
                          <p className="px-4 py-3 text-sm text-[#063D30]/60">
                            Nenhuma empresa encontrada para este nome.
                          </p>
                        )}
                        {filteredEmpresas.map((emp) => (
                          <button
                            key={emp.id}
                            type="button"
                            role="option"
                            aria-selected={selectedEmpresa?.id === emp.id}
                            onClick={() => handleSelectEmpresa(emp)}
                            className="w-full text-left px-4 py-2.5 text-sm text-[#063D30] hover:bg-[#063D30]/5 flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{empresaDisplayName(emp)}</span>
                            {selectedEmpresa?.id === emp.id && (
                              <Check className="w-4 h-4 text-[#116B50] shrink-0" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Logo redonda da empresa abaixo do campo (upload > fallback oficial > iniciais) */}
                  {selectedEmpresa && (
                    <div className="flex justify-center pt-2">
                      <div
                        className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#063D30]/15 bg-white shadow-sm flex items-center justify-center"
                        role="img"
                        aria-label={`Logo da empresa ${empresaDisplayName(selectedEmpresa)}`}
                      >
                        {empresaLogoUrl ? (
                          <img
                            src={empresaLogoUrl}
                            alt=""
                            width={80}
                            height={80}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span
                            className="w-full h-full flex items-center justify-center text-xl font-bold text-white"
                            style={{ backgroundColor: HURAM_PALETTE.green }}
                          >
                            {initialsFor(empresaDisplayName(selectedEmpresa))}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {!selectedEmpresa && (
                    <p className="text-xs text-[#063D30]/70 leading-relaxed">
                      Selecione sua empresa para entrar (busque pelo nome e toque na lupa).
                    </p>
                  )}
                </div>

                {/* E-mail ou usuário */}
                <div className="space-y-1.5">
                  <Label htmlFor="login-username" className="text-sm font-semibold text-[#063D30]">
                    E-mail ou usuário
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#063D30]/55 pointer-events-none" />
                    <Input
                      id="login-username"
                      type="text"
                      value={username}
                      onChange={handleUsernameChange}
                      placeholder="voce@empresa.com.br ou usuário"
                      className="pl-10 pr-10 h-11 rounded-xl bg-white border-[#063D30]/25 text-[#063D30] placeholder:text-[#063D30]/45 focus-visible:border-[#063D30] focus-visible:ring-[#063D30]/20"
                      autoComplete="username"
                    />
                    {username && (
                      <button
                        type="button"
                        onClick={handleClearIdentity}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#063D30]/60 hover:text-[#063D30] hover:bg-[#063D30]/5 transition-colors focus-visible:ring-2 focus-visible:ring-[#063D30]/40"
                        aria-label="Limpar usuário salvo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {(fieldErrors.email || fieldErrors.username) && (
                    <p className="text-xs text-red-600 font-medium pl-1">
                      {fieldErrors.email || fieldErrors.username}
                    </p>
                  )}
                </div>

                {/* Senha */}
                <div className="space-y-1.5">
                  <Label htmlFor="login-password" className="text-sm font-semibold text-[#063D30]">
                    Senha
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#063D30]/55 pointer-events-none" />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={handlePasswordChange}
                      placeholder="Sua senha"
                      className="pl-10 pr-10 h-11 rounded-xl bg-white border-[#063D30]/25 text-[#063D30] placeholder:text-[#063D30]/45 focus-visible:border-[#063D30] focus-visible:ring-[#063D30]/20"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#063D30]/60 hover:text-[#063D30] transition-colors focus-visible:ring-2 focus-visible:ring-[#063D30]/40"
                      aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-xs text-red-600 font-medium pl-1">{fieldErrors.password}</p>
                  )}
                </div>

                {/* Lembrar meu acesso + Esqueci a senha */}
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="login-lembrar"
                    className="flex items-center gap-2 text-sm text-[#063D30] cursor-pointer select-none"
                  >
                    <input
                      id="login-lembrar"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => handleRememberMeChange(e.target.checked)}
                      className="w-4 h-4 rounded border-[#063D30]/40 text-[#063D30] accent-[#063D30] focus-visible:ring-2 focus-visible:ring-[#C69B45] focus-visible:ring-offset-1 cursor-pointer"
                    />
                    Lembrar meu acesso
                  </label>
                  <Link
                    to="/admin/recuperar-senha"
                    className="text-sm font-semibold text-[#116B50] hover:text-[#063D30] hover:underline transition-colors"
                  >
                    Esqueci a senha
                  </Link>
                </div>

                {/* Aviso de inatividade */}
                {inactivityNotice && (
                  <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 rounded-xl p-3 border border-amber-300">
                    <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#C69B45]" />
                    <span className="leading-relaxed font-medium">{inactivityNotice}</span>
                  </div>
                )}

                {/* Erro geral (inclui falta de vínculo com a empresa) */}
                {error && !hasFieldError && (
                  <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 rounded-xl p-3 border border-red-300">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                    <span className="font-medium">{error}</span>
                  </div>
                )}

                {/* Botão Entrar — verde predominante do Huram */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-xl bg-[#063D30] text-white font-semibold text-base shadow-[0_10px_24px_rgba(6,61,48,0.35)] hover:bg-[#0B3D2E] hover:shadow-[0_12px_28px_rgba(6,61,48,0.45)] transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69B45] focus-visible:ring-offset-2"
                >
                  {submitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Entrando…
                    </span>
                  ) : (
                    'Entrar'
                  )}
                </button>

                {/* Texto de proteção */}
                <p className="flex items-center justify-center gap-1.5 text-[11px] sm:text-xs text-[#063D30]/70 text-center pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Acesso protegido pelo backend Huram. Nunca compartilhe sua senha.</span>
                </p>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* Rodapé no final da página */}
      <footer className="w-full px-4 py-4 text-center text-xs sm:text-sm text-[#063D30]/80 space-y-1">
        <p>© 2026 Huram — Sistema Inteligente de Gestão.</p>
        <p>
          <a
            href="https://saftecnologiaegestao.com.br/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#C69B45]/70 underline-offset-2 hover:text-[#063D30] transition-colors"
          >
            Site criado e gerenciado por SAF TECNOLOGIA E GESTAO LTDA — CNPJ 65.768.215/0001-00
          </a>
        </p>
      </footer>
    </div>
  )
}

// Wrapper local em torno do SDK PocketBase para não importar o client duas formas
async function pbListEmpresas(): Promise<EmpresaBrand[]> {
  const { default: pbClient } = await import('@/lib/pocketbase/client')
  return pbClient.collection('empresas').getFullList<EmpresaBrand>({
    sort: '-padrao,name',
    requestKey: null,
  })
}

export default LoginScreen
