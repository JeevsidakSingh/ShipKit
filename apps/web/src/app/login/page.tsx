import { LoginButton } from './login-button';

/**
 * Login page — shown to unauthenticated users trying to access protected routes.
 */
export default function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string; next?: string };
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-sm space-y-6 px-4">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold tracking-tight">ShipKit</h1>
          <p className="text-muted-foreground">Production readiness scanner for AI-built apps</p>
        </div>

        {searchParams.error === 'auth_failed' && (
          <p className="text-center text-sm text-destructive">
            Sign-in failed — please try again.
          </p>
        )}

        <LoginButton next={searchParams.next ?? '/dashboard'} />

        <p className="text-center text-xs text-muted-foreground">
          By signing in you agree to our terms of service.
        </p>
      </div>
    </div>
  );
}
