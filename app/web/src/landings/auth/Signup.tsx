import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authClient, getAuthConfigurationMessage, getAuthErrorMessage, isNeonAuthConfigured } from '../../auth/auth-client';
import Navbar from '../home/Navbar';
import Footer from '../Footer';

export default function Signup() {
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
        const name = String(formData.get('fullName') ?? '').trim();
        const email = String(formData.get('email') ?? '').trim();
        const password = String(formData.get('password') ?? '');
        const confirmPassword = String(formData.get('confirmPassword') ?? '');

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setIsSubmitting(true);

        try {
            const result = await authClient.signUp.email({ email, password, name });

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

            <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(73,75,214,0.15),_transparent_70%)]" />

            <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-28 sm:px-6">
                <section className="w-full max-w-md rounded-xl border border-[#6366f1]/20 bg-[#0A0A0A]/95 p-8 shadow-2xl backdrop-blur-3xl sm:p-10">
                    <div className="mb-8 text-center">
                        <h1 className="primary-font mb-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                            Create Account
                        </h1>
                        <p className="text-base leading-6 text-zinc-400">
                            Join your luxury video space.
                        </p>
                    </div>

                    <form className="space-y-5" onSubmit={handleSubmit}>
                        <div>
                            <label
                                className="mb-2 block px-2 text-sm font-semibold uppercase tracking-[0.08em] text-zinc-400"
                                htmlFor="full-name"
                            >
                                Full Name
                            </label>
                            <input
                                autoComplete="name"
                                className="w-full border-0 border-b border-[#3a3939] bg-[#1c1b1b] px-2 py-3 text-base text-white outline-none transition-colors duration-300 placeholder:text-[#918f9a] focus:border-[#494bd6] focus:ring-0"
                                id="full-name"
                                name="fullName"
                                placeholder="Enter your full name"
                                required
                                type="text"
                            />
                        </div>

                        <div>
                            <label
                                className="mb-2 block px-2 text-sm font-semibold uppercase tracking-[0.08em] text-zinc-400"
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
                                className="mb-2 block px-2 text-sm font-semibold uppercase tracking-[0.08em] text-zinc-400"
                                htmlFor="password"
                            >
                                Password
                            </label>
                            <input
                                autoComplete="new-password"
                                className="w-full border-0 border-b border-[#3a3939] bg-[#1c1b1b] px-2 py-3 text-base text-white outline-none transition-colors duration-300 placeholder:text-[#918f9a] focus:border-[#494bd6] focus:ring-0"
                                id="password"
                                name="password"
                                placeholder="Create a password"
                                required
                                type="password"
                            />
                        </div>

                        <div>
                            <label
                                className="mb-2 block px-2 text-sm font-semibold uppercase tracking-[0.08em] text-zinc-400"
                                htmlFor="confirm-password"
                            >
                                Confirm Password
                            </label>
                            <input
                                autoComplete="new-password"
                                className="w-full border-0 border-b border-[#3a3939] bg-[#1c1b1b] px-2 py-3 text-base text-white outline-none transition-colors duration-300 placeholder:text-[#918f9a] focus:border-[#494bd6] focus:ring-0"
                                id="confirm-password"
                                name="confirmPassword"
                                placeholder="Confirm your password"
                                required
                                type="password"
                            />
                        </div>

                        <label className="flex items-start gap-2 pt-1 text-xs font-medium leading-5 text-zinc-400">
                            <input
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#3a3939] bg-[#1c1b1b] text-[#494bd6] focus:ring-[#494bd6]"
                                id="terms"
                                name="terms"
                                required
                                type="checkbox"
                            />
                            <span>
                                I agree to the{' '}
                                <a
                                    className="text-white underline decoration-[#3a3939] underline-offset-4 transition-colors duration-300 hover:text-[#494bd6]"
                                    href="#"
                                >
                                    Terms
                                </a>{' '}
                                &amp;{' '}
                                <a
                                    className="text-white underline decoration-[#3a3939] underline-offset-4 transition-colors duration-300 hover:text-[#494bd6]"
                                    href="#"
                                >
                                    Privacy Policy
                                </a>
                            </span>
                        </label>

                        {error && (
                            <p className="rounded-lg border border-red-400/30 bg-red-950/30 px-3 py-2 text-sm text-red-200" role="alert">
                                {error}
                            </p>
                        )}

                        <div className="pt-1">
                            <button
                                className="w-full cursor-pointer rounded-full bg-[#3739B8] px-[24px] py-[12px] text-base font-semibold text-white transition-colors duration-300 hover:bg-[#BCBFE3] hover:text-[#0e0e0e] focus:outline-none focus:ring-2 focus:ring-[#3739B8] focus:ring-offset-2 focus:ring-offset-[#0A0A0A]"
                                disabled={isSubmitting}
                                type="submit"
                            >
                                {isSubmitting ? 'Creating Account...' : 'Create Account'}
                            </button>
                        </div>
                    </form>

                    <p className="mt-8 text-center text-base leading-6 text-zinc-400">
                        Already have an account?{' '}
                        <Link
                            className="font-semibold text-[#494bd6] transition-colors duration-300 hover:text-white"
                            to="/login"
                        >
                            Sign In
                        </Link>
                    </p>
                </section>
            </main>

            <Footer />
        </div>
    );
}
