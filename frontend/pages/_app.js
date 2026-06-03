import '../styles/globals.css';
import Link from 'next/link';
import { Plus_Jakarta_Sans } from 'next/font/google';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

export default function App({ Component, pageProps }) {
  return (
    <div className={`${plusJakartaSans.className} min-h-screen text-slate-100 flex flex-col`}>
      <nav className="glass-panel mx-4 mt-4 px-6 py-4 flex items-center justify-between z-10 sticky top-4">
        <div className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-400">
          Agentic OS
        </div>
        <div className="flex space-x-6 text-sm font-medium">
          <Link href="/" className="hover:text-blue-400 transition-colors">Submit Lead</Link>
          <Link href="/leads" className="hover:text-blue-400 transition-colors">All Leads</Link>
          <Link href="/audit" className="hover:text-blue-400 transition-colors">Audit Log</Link>
        </div>
      </nav>
      <main className="flex-1 p-8">
        <Component {...pageProps} />
      </main>
    </div>
  );
}
