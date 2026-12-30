import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { lazy, StrictMode, Suspense } from 'react';
import ReactDOM from 'react-dom/client';

import '@/styles/theme.css';
import './index.css';
import { routeTree } from './routeTree.gen';
import { ErrorBoundary, RouteError } from './ui';

import { carrySubject, transitionBetween } from '@/utils/depth';

const router = createRouter({
  routeTree,
  defaultErrorComponent: RouteError,
  defaultViewTransition: {
    types: ({ fromLocation, toLocation }) => {
      carrySubject(fromLocation?.pathname, toLocation.pathname);
      return transitionBetween(fromLocation?.pathname, toLocation.pathname);
    },
  },
});

const ReactQueryDevtools = lazy(async () => {
  const { ReactQueryDevtools: Devtools } =
    await import('@tanstack/react-query-devtools');
  return { default: Devtools };
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
});

// Hot reloads run this file again: one root is enough.
const container = document.getElementById('root')!;
if (!container.innerHTML) {
  ReactDOM.createRoot(container).render(
    <StrictMode>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
          {import.meta.env.DEV ? (
            <Suspense fallback={null}>
              <ReactQueryDevtools
                initialIsOpen={false}
                buttonPosition="bottom-right"
              />
            </Suspense>
          ) : null}
        </QueryClientProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
