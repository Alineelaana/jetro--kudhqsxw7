import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import pb from '@/lib/pocketbase/client'
import { translatePbMessage } from '@/lib/pocketbase/translate'
import {
  KeyRound,
  AlertCircle,
  CheckCircle,
  Loader2,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldAlert,
} from 'lucide-react'

/**
 * Tela de redefinição de senha do ERP Huram, aberta pelo link do e-mail de
 * "Esqueci minha senha". O e-mail chega com ?token=... (e opcionalmente o
 * e-mail do usuário); esta rota lê os parâmetros e chama confirmPasswordReset
 * da coleção `users`. Erros amigáveis: token inválido/expirado, senhas que
 * não conferem, senha fora da política do backend.
 */
export default function UserPasswordReset() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const emailParam = searchParams.get('email') || ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [fatal, setFatal] = useState(false)

  useEffect(() => {
    if (!token) {
      setError('Link inválido: token de redefinição ausente. Solicite um novo link.')
      setFatal(true)
    }
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!password || !confirm) {
      setError('Preencha a nova senha e a confirmação.')
      return
    }
    if (password !== confirm) {
      setError('As senhas não conferem.')
      return
    }
    if (password.length < 8) {
      setError('A nova senha deve ter pelo menos 8 caracteres.')
      return
    }

    setSubmitting(true)
    try {
      // Assinatura do SDK (pocketbase ~0.26): (token, novaSenha, confirmacao)
      await pb.collection('users').confirmPasswordReset(token, password, confirm)
      setSuccess(true)
    } catch (err: unknown) {
      const message =
        typeof err === 'object' && err && 'response' in err
          ? String((err as { response?: { message?: string } }).response?.message || '')
          : err instanceof Error
            ? err.message
            : ''
      const traduzida = translatePbMessage(message)
      if (message.toLowerCase().includes('token')) {
        setError('Token inválido ou expirado. Solicite um novo link de redefinição.')
        setFatal(true)
      } else if (
        message.toLowerCase().includes('length') ||
        message.toLowerCase().includes('character')
      ) {
        setError('A nova senha deve ter pelo menos 8 caracteres.')
      } else {
        setError(
          traduzida && traduzida !== message
            ? traduzida
            : 'Não foi possível redefinir a senha. Solicite um novo link.',
        )
      }
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-12 bg-[#063D30]">
      <Card className="w-full max-w-md border-2 border-[#C69B45]/40 shadow-2xl bg-white">
        <CardHeader className="bg-[#063D30] text-white border-b border-[#C69B45]/40 pb-6 rounded-t-lg">
          <CardTitle className="text-xl sm:text-2xl font-black text-center text-white flex items-center justify-center gap-2">
            <KeyRound className="w-6 h-6 text-[#C69B45]" /> Redefinir Senha — HURAM
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          {success ? (
            <div className="space-y-4 text-center">
              <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto" />
              <p className="text-sm text-foreground font-medium">Senha redefinida com sucesso!</p>
              <p className="text-sm text-muted-foreground">
                Use sua nova senha para entrar no sistema.
              </p>
              {/* O login do Huram fica na rota raiz "/" (RootRoute: sem sessão → login) */}
              <Button asChild className="bg-[#063D30] hover:bg-[#042820] text-white font-bold">
                <Link
                  to="/"
                  state={{
                    passwordResetMessage:
                      'Senha alterada com sucesso! Faça login com a sua nova senha.',
                  }}
                >
                  <ArrowLeft className="w-4 h-4 mr-2" /> Ir para o login
                </Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {emailParam ? (
                  <>
                    Definindo nova senha para <strong>{emailParam}</strong>. Escolha uma senha com
                    pelo menos 8 caracteres.
                  </>
                ) : (
                  'Escolha sua nova senha com pelo menos 8 caracteres.'
                )}
              </p>
              <div className="space-y-1.5">
                <Label htmlFor="user-reset-password" className="text-sm font-semibold">
                  Nova senha
                </Label>
                <div className="relative">
                  <Input
                    id="user-reset-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10 focus-visible:ring-[#063D30] border-border"
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-reset-confirm" className="text-sm font-semibold">
                  Confirmar nova senha
                </Label>
                <Input
                  id="user-reset-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="focus-visible:ring-[#063D30] border-border"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              {error && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3 border border-destructive/30">
                  {fatal ? (
                    <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  )}
                  <span className="font-medium">{error}</span>
                </div>
              )}
              <Button
                type="submit"
                size="lg"
                className="w-full bg-[#063D30] hover:bg-[#042820] text-white font-extrabold text-base shadow-lg h-12 rounded-xl"
                disabled={submitting || fatal}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" /> Redefinindo...
                  </>
                ) : (
                  'Redefinir senha'
                )}
              </Button>
              <Link
                to="/"
                state={{
                  passwordResetMessage:
                    'Senha alterada com sucesso! Faça login com a sua nova senha.',
                }}
                className="block text-center text-sm text-[#063D30] hover:underline font-bold pt-2"
              >
                Voltar ao login
              </Link>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
