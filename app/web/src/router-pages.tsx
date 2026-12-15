import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';

export function RouteErrorBoundary() {
    const error = useRouteError();
    const message = isRouteErrorResponse(error)
        ? error.status === 404
            ? 'The page you requested does not exist.'
            : error.statusText || 'The page could not be loaded.'
        : 'Something went wrong while loading this page.';

    return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-[#050505] px-6 text-center text-white">
            <p className="primary-font text-sm font-semibold uppercase tracking-[0.2em] text-[#494bd6]">
                Face Time
            </p>
            <h1 className="primary-font mt-4 text-4xl font-bold tracking-tight">
                Page unavailable
            </h1>
            <p className="mt-3 max-w-md text-zinc-400">{message}</p>
            <Link
                className="mt-8 rounded-full bg-[#3739B8] px-6 py-3 font-semibold text-white transition-colors duration-300 hover:bg-[#BCBFE3] hover:text-[#0e0e0e]"
                to="/"
            >
                Return home
            </Link>
        </main>
    );
}

export function NotFoundPage() {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-[#050505] px-6 text-center text-white">
            <p className="primary-font text-sm font-semibold uppercase tracking-[0.2em] text-[#494bd6]">
                404
            </p>
            <h1 className="primary-font mt-4 text-4xl font-bold tracking-tight">
                This room does not exist
            </h1>
            <p className="mt-3 max-w-md text-zinc-400">
                The page may have moved or the link may be incorrect.
            </p>
            <Link
                className="mt-8 rounded-full bg-[#3739B8] px-6 py-3 font-semibold text-white transition-colors duration-300 hover:bg-[#BCBFE3] hover:text-[#0e0e0e]"
                to="/"
            >
                Return home
            </Link>
        </main>
    );
}
