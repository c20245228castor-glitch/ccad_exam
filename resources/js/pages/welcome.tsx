import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Droplets } from 'lucide-react';

import { type SharedData } from '@/types';

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const user = auth?.user ?? null;

    return (
        <>
            <Head title="WET wiw" />
            <main className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
                <div className="pointer-events-none absolute -top-48 -right-40 size-[36rem] rounded-full border border-cyan-300/10" />
                <div className="pointer-events-none absolute -bottom-64 -left-40 size-[38rem] rounded-full border border-cyan-300/10" />

                <header className="relative mx-auto flex max-w-7xl items-center gap-3 px-6 py-6 md:px-12">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-cyan-400 text-slate-950">
                        <Droplets className="size-6" aria-hidden="true" />
                    </span>
                    <span className="text-lg font-bold tracking-tight">WET wiw</span>
                </header>

                <section className="relative mx-auto grid min-h-[calc(100vh-5rem)] max-w-7xl items-center gap-12 px-6 py-12 md:grid-cols-2 md:px-12">
                    <div className="max-w-xl">
                        <p className="mb-5 text-sm font-semibold tracking-[0.2em] text-cyan-300">MUNICIPAL WATER SERVICES</p>
                        <h1 className="text-5xl leading-[1.08] font-bold tracking-tight sm:text-6xl lg:text-7xl">
                            Water services,
                            <span className="mt-2 block bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">made simple.</span>
                        </h1>
                        <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">Municipal Water Billing &amp; Meter Reading System</p>

                        <div className="mt-9 flex flex-wrap gap-3">
                            {user ? (
                                <>
                                    <Link
                                        href={route('dashboard')}
                                        className="inline-flex h-12 items-center gap-2 rounded-xl bg-cyan-400 px-5 font-semibold text-slate-950 transition hover:bg-cyan-300"
                                    >
                                        Open dashboard
                                        <ArrowRight className="size-4" aria-hidden="true" />
                                    </Link>
                                    <Link
                                        href={route('logout')}
                                        method="post"
                                        as="button"
                                        className="h-12 rounded-xl border border-white/20 px-5 font-semibold transition hover:bg-white/10"
                                    >
                                        Log out
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link
                                        href={route('login')}
                                        className="inline-flex h-12 items-center gap-2 rounded-xl bg-cyan-400 px-5 font-semibold text-slate-950 transition hover:bg-cyan-300"
                                    >
                                        Log in
                                        <ArrowRight className="size-4" aria-hidden="true" />
                                    </Link>
                                    <Link
                                        href={route('register')}
                                        className="h-12 rounded-xl border border-white/20 px-5 font-semibold transition hover:bg-white/10"
                                    >
                                        Create account
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="relative flex min-h-80 items-center justify-center md:min-h-[30rem]">
                        <div className="absolute size-72 rounded-full border border-cyan-200/15 sm:size-96" />
                        <div className="absolute size-56 rounded-full border border-cyan-200/20 sm:size-72" />
                        <div className="relative flex size-48 items-center justify-center rounded-full bg-gradient-to-br from-cyan-300 to-blue-600 shadow-[0_0_100px_rgba(34,211,238,0.3)] sm:size-64">
                            <Droplets className="size-24 text-white sm:size-32" strokeWidth={1.4} aria-hidden="true" />
                        </div>
                    </div>
                </section>
            </main>
        </>
    );
}
