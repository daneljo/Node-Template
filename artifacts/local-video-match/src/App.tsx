import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { AnimatePresence } from 'framer-motion';
import { ClerkProvider, SignIn, SignUp } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { dark } from '@clerk/themes';
import { AppProvider } from '@/context/AppContext';
import Landing from '@/pages/Landing';
import Waiting from '@/pages/Waiting';
import Call from '@/pages/Call';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient();

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

// REQUIRED — copy verbatim. Resolves the key from hostname so the same build
// works across Clerk custom domains. Do not inline the env var directly.
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

// REQUIRED — copy verbatim. Empty in dev (intentional), auto-set in prod.
// Do NOT gate on import.meta.env.PROD — the empty dev value is intentional.
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

const clerkAppearance = {
  baseTheme: dark,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: 'hsl(262, 83%, 62%)',
    colorForeground: '#ffffff',
    colorMutedForeground: 'rgba(255,255,255,0.45)',
    colorDanger: 'hsl(0, 84%, 60%)',
    colorBackground: 'hsl(240, 15%, 8%)',
    colorInput: 'rgba(255,255,255,0.08)',
    colorInputForeground: '#ffffff',
    colorNeutral: 'rgba(255,255,255,0.15)',
    fontFamily: 'Space Grotesk, sans-serif',
    borderRadius: '0.75rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: {
      background: 'hsl(240, 15%, 8%)',
      border: '1px solid rgba(124, 58, 237, 0.2)',
      borderRadius: '1.25rem',
      width: '440px',
      maxWidth: '100%',
      overflow: 'hidden',
      boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
    },
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: { color: 'white', fontWeight: '700' },
    headerSubtitle: { color: 'rgba(255,255,255,0.45)' },
    socialButtonsBlockButtonText: { color: 'rgba(255,255,255,0.8)' },
    formFieldLabel: { color: 'rgba(255,255,255,0.7)' },
    footerActionLink: { color: 'hsl(262, 83%, 72%)' },
    footerActionText: { color: 'rgba(255,255,255,0.4)' },
    dividerText: { color: 'rgba(255,255,255,0.3)' },
    identityPreviewEditButton: { color: 'hsl(262, 83%, 72%)' },
    formFieldSuccessText: { color: '#10b981' },
    alertText: { color: 'rgba(255,255,255,0.8)' },
    logoBox: { marginBottom: '4px' },
    logoImage: { height: '40px', width: 'auto' },
    socialButtonsBlockButton: {
      borderColor: 'rgba(255,255,255,0.1)',
      backgroundColor: 'rgba(255,255,255,0.05)',
    },
    formButtonPrimary: {
      background: 'linear-gradient(135deg, hsl(262,83%,52%), hsl(280,70%,55%))',
    },
    formFieldInput: {
      backgroundColor: 'rgba(255,255,255,0.06)',
      borderColor: 'rgba(255,255,255,0.1)',
      color: 'white',
    },
    footerAction: { borderColor: 'rgba(255,255,255,0.06)' },
    dividerLine: { backgroundColor: 'rgba(255,255,255,0.08)' },
    alert: { borderColor: 'rgba(255,255,255,0.1)' },
    otpCodeFieldInput: {
      backgroundColor: 'rgba(255,255,255,0.06)',
      borderColor: 'rgba(255,255,255,0.1)',
      color: 'white',
    },
    formFieldRow: {},
    main: {},
  },
};

function SignInPage() {
  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-4"
      style={{ background: 'hsl(240 15% 4%)' }}
    >
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div
      className="flex min-h-[100dvh] items-center justify-center px-4"
      style={{ background: 'hsl(240 15% 4%)' }}
    >
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
      />
    </div>
  );
}

function Router() {
  return (
    <AnimatePresence mode="wait">
      <Switch>
        <Route path="/" component={Landing} />
        {/* REQUIRED — /*? optional wildcard matches bare URL + Clerk OAuth sub-paths */}
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/waiting" component={Waiting} />
        <Route path="/call" component={Call} />
        <Route component={NotFound} />
      </Switch>
    </AnimatePresence>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppProvider>
            <Router />
          </AppProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
