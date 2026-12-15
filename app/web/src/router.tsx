import { createBrowserRouter } from 'react-router-dom';
import Home from './landings/home/Home';
import { NotFoundPage, RouteErrorBoundary } from './router-pages';

export const router = createBrowserRouter([
    {
        id: 'root',
        path: '/',
        Component: Home,
        errorElement: <RouteErrorBoundary />,
    },
    {
        id: 'login',
        path: '/login',
        lazy: async () => {
            const module = await import('./landings/auth/Login');

            return { Component: module.default };
        },
        errorElement: <RouteErrorBoundary />,
    },
    {
        id: 'signup',
        path: '/signup',
        lazy: async () => {
            const module = await import('./landings/auth/Signup');

            return { Component: module.default };
        },
        errorElement: <RouteErrorBoundary />,
    },
    {
        id: 'not-found',
        path: '*',
        Component: NotFoundPage,
    },
]);
