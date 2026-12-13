import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authClient, getAuthConfigurationMessage, getAuthErrorMessage, isNeonAuthConfigured } from '../../auth/auth-client';
import Navbar from '../home/Navbar';
import Footer from '../Footer';

export default function Login() {
    const navigate = useNavigate();
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');

        if (!isNeonAuthConfigured) {
            setError(getAuthConfigurationMessage());
            return;
        }

        const formData = new FormData(event.currentTarget);
        const email = String(formData.get('email') ?? '').trim();
        const password = String(formData.get('password') ?? '');

        setIsSubmitting(true);

        try {
            const result = await authClient.signIn.email({ email, password });

            if (result.error) {
                setError(getAuthErrorMessage(result.error));
                return;
            }

            navigate('/');
        } catch (submissionError) {
            setError(getAuthErrorMessage(submissionError));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#050505] text-white">
            <Navbar />

            <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_45%,_rgba(73,75,214,0.18),_transparent_68%)]" />

            <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-28 sm:px-6">
                <section className="w-full max-w-md rounded-xl border border-[#6366f1]/20 bg-[#0A0A0A]/95 p-8 shadow-2xl backdrop-blur-3xl sm:p-10">
                    <div className="mb-8 text-center">
                        <h1 className="primary-font mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                            Welcome Back
                        </h1>
                        <p className="text-base leading-6 text-zinc-400">
                            Sign in to your luxury video space.
                        </p>
                    </div>

                    <form className="space-y-6" onSubmit={handleSubmit}>
                        <div>
                            <label
                                className="mb-2 block text-sm font-semibold uppercase tracking-[0.08em] text-zinc-400 px-2"
                                htmlFor="email"
                            >
                                Email Address
                            </label>
                            <input
                                autoComplete="email"
                                className="w-full border-0 border-b border-[#3a3939] bg-[#1c1b1b] px-2 py-3 text-base text-white outline-none transition-colors duration-300 placeholder:text-[#918f9a] focus:border-[#494bd6] focus:ring-0"
                                id="email"
                                name="email"
                                placeholder="Enter your email"
                                required
                                type="email"
                            />
                        </div>

                        <div>
                            <label
                                className="mb-2 block text-sm font-semibold uppercase tracking-[0.08em] text-zinc-400 px-2"
                                htmlFor="password"
                            >
                                Password
                            </label>
                            <input
                                autoComplete="current-password"
                                className="w-full border-0 border-b border-[#3a3939] bg-[#1c1b1b] px-2 py-3 text-base text-white outline-none transition-colors duration-300 placeholder:text-[#918f9a] focus:border-[#494bd6] focus:ring-0"
                                id="password"
                                name="password"
                                placeholder="Enter your password"
                                required
                                type="password"
                            />
                        </div>

                        <div className="flex items-center justify-between gap-4 pt-1">
                            <label className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] text-zinc-400">
                                <input
                                    className="h-4 w-4 rounded border-[#3a3939] bg-[#1c1b1b] text-[#494bd6] focus:ring-[#494bd6]"
                                    name="rememberMe"
                                    type="checkbox"
                                />
                                Remember me
                            </label>
                            <a
                                className="text-xs font-medium uppercase tracking-[0.08em] text-zinc-400 transition-colors duration-300 hover:text-[#494bd6]"
                                href="#"
                            >
                                Forgot Password?
                            </a>
                        </div>

                        {error && (
                            <p className="rounded-lg border border-red-400/30 bg-red-950/30 px-3 py-2 text-sm text-red-200" role="alert">
                                {error}
                            </p>
                        )}

                        <button
                            className="w-full cursor-pointer rounded-full bg-[#3739B8] px-[24px] py-[12px] text-base font-semibold text-white transition-colors duration-300 hover:bg-[#BCBFE3] hover:text-[#0e0e0e] focus:outline-none focus:ring-2 focus:ring-[#3739B8] focus:ring-offset-2 focus:ring-offset-[#0A0A0A]"
                            disabled={isSubmitting}
                            type="submit"
                        >
                            {isSubmitting ? 'Signing In...' : 'Login'}
                        </button>
                    </form>

                    <p className="mt-8 text-center text-base leading-6 text-zinc-400">
                        Don&apos;t have an account?{' '}
                        <Link
                            className="font-semibold text-[#494bd6] transition-colors duration-300 hover:text-white"
                            to="/signup"
                        >
                            Sign Up
                        </Link>
                    </p>
                </section>
            </main>

            <Footer />
        </div>
    )
}
